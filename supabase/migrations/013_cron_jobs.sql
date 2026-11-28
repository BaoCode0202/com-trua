-- =====================================================================
-- 013_cron_jobs.sql — Cron chốt mâm, nhắc chốt, báo dòng hoàn, đối soát SePay (Phase 9)
--   Worker gọi bằng service role trong cron `*/5` (PLAN mục 12).
--   • Việc cần báo Discord được "nhận" (claim) bằng một câu UPDATE/INSERT ... RETURNING: hai lượt
--     cron chồng nhau cũng không báo trùng. Gửi Discord lỗi thì Worker trả lại (release_cron_claims)
--     để lượt sau gửi lại.
--   • claim_closing_reminders: mâm hôm nay còn 5–15 phút tới giờ chốt, chưa nhắc.
--   • claim_closing_announcements: mâm hôm nay đã chốt, chưa báo (tách khỏi close_due_menus: lỗi
--     đọc dữ liệu hay Discord sau khi chốt thì lượt sau báo lại, không mất bảng gửi quán).
--   • claim_new_refunds: dòng hoàn đang chờ chưa báo #com-admin. Dòng có sẵn coi như đã báo.
--   • apply_bank_transaction (thay bản 009): thêm chặn ghi trùng giữa webhook và đối soát. Tài liệu
--     SePay không nói id của API trùng id của webhook: cùng một giao dịch có thể mang hai id. Giao
--     dịch từ NGUỒN KHÁC (webhook ↔ đối soát) mà cùng số tiền và cùng mã tham chiếu ngân hàng hoặc
--     cùng giờ ngân hàng → nghi trùng: KHÔNG ghi (ghi là cộng tiền hai lần), lưu vào
--     bank_transaction_suspects để admin xem. Khoá theo số tiền để webhook và đối soát không ghi
--     song song.
--   • reconcile_bank_transaction: đối soát gọi apply_bank_transaction với nguồn 'reconcile'.
--   • known_sepay_ids: id đã ghi hoặc đã lưu là nghi trùng (đối soát bỏ qua).
--   • claim_foreign_account_alerts: tiền mang mã đơn có thật vào tài khoản khác Cài đặt → mỗi giao
--     dịch cảnh báo một lần. Chỉ lưu id, không lưu gì khác của tài khoản lạ.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Mâm: nhắc chốt, báo đã chốt
-- ---------------------------------------------------------------------
alter table daily_menus add column reminder_sent_at timestamptz;
alter table daily_menus add column closing_announced_at timestamptz;

-- Cửa sổ 10 phút (15 → 5 phút trước giờ chốt): cron 5 phút rơi vào ít nhất một lần, lỡ một nhịp
-- vẫn kịp; dưới 5 phút thì thôi.
create function claim_closing_reminders() returns setof daily_menus
language plpgsql security definer set search_path = public as $$
begin
  return query
    update daily_menus
       set reminder_sent_at = now()
     where status = 'published'
       and reminder_sent_at is null
       and menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date
       and now() >= closes_at - interval '15 minutes'
       and now() <= closes_at - interval '5 minutes'
    returning *;
end $$;

-- Chỉ mâm hôm nay: menu ngày cũ còn sót (VD trước khi có cron) chốt lặng lẽ.
create function claim_closing_announcements() returns setof daily_menus
language plpgsql security definer set search_path = public as $$
begin
  return query
    update daily_menus
       set closing_announced_at = now()
     where status = 'closed'
       and closing_announced_at is null
       and menu_date = (now() at time zone 'Asia/Ho_Chi_Minh')::date
    returning *;
end $$;


-- ---------------------------------------------------------------------
-- Báo #com-admin "Cần hoàn tiền"
-- ---------------------------------------------------------------------
alter table refunds add column notified_at timestamptz;
update refunds set notified_at = created_at;

create function claim_new_refunds(p_limit int)
returns table (id bigint, amount int, reason refund_reason, order_code text,
               customer_name text, is_simulated boolean)
language plpgsql security definer set search_path = public as $$
begin
  return query
    with claimed as (
      update refunds r
         set notified_at = now()
       where r.id in (select x.id from refunds x
                       where x.status = 'pending' and x.notified_at is null
                       order by x.id
                       limit greatest(p_limit, 0)
                         for update skip locked)
      returning r.*
    )
    select c.id, c.amount, c.reason, o.code, p.full_name,
           -- Như trang admin: dòng hoàn gắn giao dịch giả lập, hoặc đơn có tiền giả lập.
           coalesce(c.bank_transaction_id < 0, false)
             or exists (select 1 from bank_transactions t
                         where t.order_id = c.order_id and t.sepay_id < 0)
      from claimed c
      left join orders o on o.id = c.order_id
      left join profiles p on p.id = c.user_id
     order by c.id;
end $$;


-- ---------------------------------------------------------------------
-- Giao dịch: chặn ghi trùng giữa webhook và đối soát
-- ---------------------------------------------------------------------
create table bank_transaction_suspects (
  sepay_id     bigint primary key,
  source       text not null check (source in ('webhook', 'reconcile')),
  -- Giao dịch đã ghi mà giao dịch này có vẻ trùng.
  suspected_of bigint not null,
  raw          jsonb not null,
  created_at   timestamptz not null default now()
);
alter table bank_transaction_suspects enable row level security;
revoke all on bank_transaction_suspects from anon, authenticated;

create or replace function apply_bank_transaction(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id           bigint := (p->>'id')::bigint;
  v_amount       int    := (p->>'transferAmount')::int;
  v_content      text   := upper(coalesce(p->>'content', ''));
  v_sepay_code   text   := substring(upper(p->>'code') from 'CM[A-Z0-9]{6}');
  v_source       text   := case when p->>'source' = 'reconcile' then 'reconcile' else 'webhook' end;
  v_ref          text   := nullif(btrim(p->>'referenceCode'), '');
  v_date         timestamptz := ((p->>'transactionDate') || '+07')::timestamptz;  -- giờ VN
  v_same         bigint;
  v_order_ids    uuid[];
  v_order_codes  text[];
  v_from_sepay   boolean;
  v_code         text;
  v_order_id     uuid;
  v_result       text;
begin
  -- Webhook và đối soát có thể ghi cùng một giao dịch cùng lúc: khoá theo số tiền để lần sau chờ
  -- lần trước commit rồi mới kiểm tra trùng.
  perform pg_advisory_xact_lock(hashtext('bank_transactions:amount:' || v_amount));

  -- Idempotent: SePay gửi lại cùng id (webhook hoặc đối soát lượt sau) thì bỏ qua.
  if exists (select 1 from bank_transactions where sepay_id = v_id)
     or exists (select 1 from bank_transaction_suspects where sepay_id = v_id) then
    return 'duplicate';
  end if;

  select t.sepay_id into v_same
    from bank_transactions t
   where t.amount = v_amount
     and case when t.raw->>'source' = 'reconcile' then 'reconcile' else 'webhook' end <> v_source
     and ((v_ref is not null and t.reference_code = v_ref) or t.transaction_date = v_date)
   order by t.sepay_id
   limit 1;
  if found then
    insert into bank_transaction_suspects (sepay_id, source, suspected_of, raw)
    values (v_id, v_source, v_same, p);
    return 'duplicate_suspect';
  end if;

  -- Phần dưới giữ nguyên như 009.
  -- Các đơn có thật khớp với ứng viên, mỗi đơn một dòng (giữ nguồn tốt nhất: mã SePay trước,
  -- rồi vị trí xuất hiện sớm nhất trong nội dung).
  select array_agg(m.id order by m.source, m.pos),
         array_agg(m.code order by m.source, m.pos),
         coalesce(bool_or(m.source = 0), false)
    into v_order_ids, v_order_codes, v_from_sepay
    from (
      select distinct on (o.id) o.id, o.code, c.source, c.pos
        from (
          select v_sepay_code as code, 0 as source, 0 as pos
          union all
          select substr(v_content, i, 8), 1, i
            from generate_series(1, greatest(length(v_content) - 7, 0)) as i
           where substr(v_content, i, 8) ~ '^CM[A-Z0-9]{6}$'
        ) c
        join orders o on o.code = c.code
       order by o.id, c.source, c.pos
    ) m;

  if v_from_sepay or coalesce(array_length(v_order_ids, 1), 0) = 1 then
    v_order_id := v_order_ids[1];
    v_code := v_order_codes[1];
  else
    -- Không khớp, hoặc nội dung nhắc tới nhiều đơn: vẫn lưu mã đoán được để admin dễ gán tay.
    v_code := coalesce(v_sepay_code,
                       substring(v_content from 'CM[A-Z0-9]{6}'),
                       nullif(upper(p->>'code'), ''));
  end if;

  insert into bank_transactions (sepay_id, code, content, amount, transaction_date,
                                 reference_code, match_status, raw)
  values (v_id, v_code, p->>'content', v_amount, v_date,
          p->>'referenceCode', 'processing', p)
  on conflict (sepay_id) do nothing;
  if not found then return 'duplicate'; end if;

  if v_order_id is null then
    v_result := 'no_order';   -- hiện ở tab "Giao dịch chưa khớp" để admin gán tay
  else
    v_result := apply_payment(v_order_id, v_amount, v_id);
  end if;

  update bank_transactions set order_id = v_order_id, match_status = v_result
   where sepay_id = v_id;
  return v_result;
end $$;

-- Đối soát: luôn ghi nguồn 'reconcile' (không tin bên gọi); trả kèm mã đơn đã khớp để Worker báo
-- #com-admin mà khỏi hỏi thêm.
create function reconcile_bank_transaction(p jsonb)
returns table (result text, order_code text)
language plpgsql security definer set search_path = public as $$
declare
  v_result text := apply_bank_transaction(p || jsonb_build_object('source', 'reconcile'));
begin
  return query
    select v_result,
           (select o.code from bank_transactions t join orders o on o.id = t.order_id
             where t.sepay_id = (p->>'id')::bigint);
end $$;

create function known_sepay_ids(p_ids bigint[]) returns setof bigint
language sql stable security definer set search_path = public as $$
  select sepay_id from bank_transactions where sepay_id = any(p_ids)
  union
  select sepay_id from bank_transaction_suspects where sepay_id = any(p_ids);
$$;


-- ---------------------------------------------------------------------
-- Cảnh báo "vào nhầm tài khoản"
-- ---------------------------------------------------------------------
create table sepay_foreign_alerts (
  sepay_id   bigint primary key,
  created_at timestamptz not null default now()
);
alter table sepay_foreign_alerts enable row level security;
revoke all on sepay_foreign_alerts from anon, authenticated;

create function claim_foreign_account_alerts(p_ids bigint[]) returns setof bigint
language plpgsql security definer set search_path = public as $$
begin
  return query
    insert into sepay_foreign_alerts (sepay_id)
    select distinct unnest(p_ids)
    on conflict (sepay_id) do nothing
    returning sepay_id;
end $$;


-- ---------------------------------------------------------------------
-- Gửi Discord lỗi: trả lại việc đã nhận để lượt cron sau gửi lại
-- ---------------------------------------------------------------------
create function release_cron_claims(p_kind text, p_ids bigint[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'reminder' then
    update daily_menus set reminder_sent_at = null where id = any(p_ids);
  elsif p_kind = 'closing' then
    update daily_menus set closing_announced_at = null where id = any(p_ids);
  elsif p_kind = 'refund' then
    update refunds set notified_at = null where id = any(p_ids) and status = 'pending';
  elsif p_kind = 'foreign_alert' then
    delete from sepay_foreign_alerts where sepay_id = any(p_ids);
  else
    raise exception 'BAD_REQUEST';
  end if;
end $$;


-- ---------------------------------------------------------------------
-- Quyền: chỉ Worker (service role)
-- ---------------------------------------------------------------------
revoke execute on function claim_closing_reminders() from public, anon, authenticated;
revoke execute on function claim_closing_announcements() from public, anon, authenticated;
revoke execute on function claim_new_refunds(int) from public, anon, authenticated;
revoke execute on function apply_bank_transaction(jsonb) from public, anon, authenticated;
revoke execute on function reconcile_bank_transaction(jsonb) from public, anon, authenticated;
revoke execute on function known_sepay_ids(bigint[]) from public, anon, authenticated;
revoke execute on function claim_foreign_account_alerts(bigint[]) from public, anon, authenticated;
revoke execute on function release_cron_claims(text, bigint[]) from public, anon, authenticated;
grant  execute on function claim_closing_reminders() to service_role;
grant  execute on function claim_closing_announcements() to service_role;
grant  execute on function claim_new_refunds(int) to service_role;
grant  execute on function apply_bank_transaction(jsonb) to service_role;
grant  execute on function reconcile_bank_transaction(jsonb) to service_role;
grant  execute on function known_sepay_ids(bigint[]) to service_role;
grant  execute on function claim_foreign_account_alerts(bigint[]) to service_role;
grant  execute on function release_cron_claims(text, bigint[]) to service_role;
