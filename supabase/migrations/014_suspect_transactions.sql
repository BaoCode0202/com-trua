-- =====================================================================
-- 014_suspect_transactions.sql — Xử lý giao dịch nghi trùng ngay trong app (Phase 10)
--   013 lưu giao dịch "nghi trùng" (khác nguồn webhook ↔ đối soát, cùng tiền, cùng mã tham chiếu
--   hoặc giờ ngân hàng) vào bank_transaction_suspects mà không ghi. Admin chưa xử lý được trong app
--   (review Phase 9). Nay ở tab "Giao dịch chưa khớp":
--   • accept_suspect_transaction: "Ghi nhận" — đúng là khoản khác → ghi như giao dịch thường
--     (khớp đơn, tiền về muộn, không khớp...).
--   • dismiss_suspect_transaction: "Bỏ qua" — đúng là trùng → đánh dấu đã xử lý.
--   Cả hai bắt buộc lý do và lưu admin đã bấm (resolved_by, id từ JWT đã verify ở Worker).
--   Dòng đã xử lý vẫn giữ để đối chiếu (đối soát không xử lý lại id đó: known_sepay_ids, 013).
--   • record_bank_transaction: phần ghi + khớp đơn tách khỏi apply_bank_transaction (như 009, không
--     chặn trùng) để "Ghi nhận" dùng lại; apply_bank_transaction = khoá + chặn trùng + phần này.
--   Mã lỗi mới: SUSPECT_NOT_FOUND, SUSPECT_RESOLVED. Dùng lại: NOTE_REQUIRED (012).
-- =====================================================================

alter table bank_transaction_suspects
  add column resolution  text check (resolution in ('accepted', 'dismissed')),
  add column resolved_at timestamptz,
  add column admin_note  text check (admin_note is null or char_length(admin_note) between 1 and 200),
  -- Admin đã bấm "Ghi nhận"/"Bỏ qua", để sau này còn biết ai quyết.
  add column resolved_by uuid references profiles (id);

-- Để trang admin đọc kèm giao dịch đã ghi mà nó giống. Giao dịch đó bị xoá (VD thử đối soát) thì
-- dòng nghi trùng vẫn còn, chỉ mất liên kết.
alter table bank_transaction_suspects alter column suspected_of drop not null;
alter table bank_transaction_suspects
  add constraint bank_transaction_suspects_suspected_of_fkey
  foreign key (suspected_of) references bank_transactions (sepay_id) on delete set null;

create index bank_transaction_suspects_open_idx
  on bank_transaction_suspects (created_at) where resolution is null;

-- Admin đọc (trang /admin/orders); ghi qua các hàm dưới (service role).
grant select on bank_transaction_suspects to authenticated;
create policy suspects_admin_select on bank_transaction_suspects for select to authenticated
  using (is_admin());
alter publication supabase_realtime add table bank_transaction_suspects;


-- Phần ghi + khớp đơn của 009, không chặn trùng. Chỉ gọi từ các hàm trong database.
create function record_bank_transaction(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id           bigint := (p->>'id')::bigint;
  v_amount       int    := (p->>'transferAmount')::int;
  v_content      text   := upper(coalesce(p->>'content', ''));
  v_sepay_code   text   := substring(upper(p->>'code') from 'CM[A-Z0-9]{6}');
  v_date         timestamptz := ((p->>'transactionDate') || '+07')::timestamptz;  -- giờ VN
  v_order_ids    uuid[];
  v_order_codes  text[];
  v_from_sepay   boolean;
  v_code         text;
  v_order_id     uuid;
  v_result       text;
begin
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


-- Như 013, phần ghi chuyển sang record_bank_transaction.
create or replace function apply_bank_transaction(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id     bigint := (p->>'id')::bigint;
  v_amount int    := (p->>'transferAmount')::int;
  v_source text   := case when p->>'source' = 'reconcile' then 'reconcile' else 'webhook' end;
  v_ref    text   := nullif(btrim(p->>'referenceCode'), '');
  v_date   timestamptz := ((p->>'transactionDate') || '+07')::timestamptz;  -- giờ VN
  v_same   bigint;
begin
  -- Webhook và đối soát có thể ghi cùng một giao dịch cùng lúc: khoá theo số tiền để lần sau chờ
  -- lần trước commit rồi mới kiểm tra trùng.
  perform pg_advisory_xact_lock(hashtext('bank_transactions:amount:' || v_amount));

  -- Idempotent: SePay gửi lại cùng id (webhook hoặc đối soát lượt sau) thì bỏ qua.
  if exists (select 1 from bank_transactions where sepay_id = v_id)
     or exists (select 1 from bank_transaction_suspects where sepay_id = v_id) then
    return 'duplicate';
  end if;

  -- Khác nguồn mà cùng tiền và cùng mã tham chiếu hoặc giờ ngân hàng: nghi trùng, không ghi.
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

  return record_bank_transaction(p);
end $$;


-- "Ghi nhận": đúng là khoản khác → ghi như giao dịch thường. Trả kết quả như apply_bank_transaction.
-- Ghi nhận nhầm là cộng tiền hai lần (hoặc sinh dòng hoàn cho tiền chưa về), nên bắt buộc lý do và
-- lưu admin đã bấm (id lấy từ JWT đã verify ở Worker, CLAUDE.md quy tắc 3).
create function accept_suspect_transaction(p_sepay_id bigint, p_admin_id uuid, p_note text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_note    text := nullif(btrim(p_note), '');
  v_amount  int;
  v_suspect bank_transaction_suspects%rowtype;
  v_result  text;
begin
  if v_note is null then raise exception 'NOTE_REQUIRED'; end if;
  -- Cùng khoá với apply_bank_transaction (theo số tiền), lấy trước khoá dòng: không chồng chéo.
  select (raw->>'transferAmount')::int into v_amount
    from bank_transaction_suspects where sepay_id = p_sepay_id;
  if not found then raise exception 'SUSPECT_NOT_FOUND'; end if;
  perform pg_advisory_xact_lock(hashtext('bank_transactions:amount:' || v_amount));

  select * into v_suspect from bank_transaction_suspects where sepay_id = p_sepay_id for update;
  if v_suspect.resolution is not null then raise exception 'SUSPECT_RESOLVED'; end if;
  -- Id đã có trong bank_transactions (id của hai nguồn trùng số nhau): không ghi đè.
  if exists (select 1 from bank_transactions where sepay_id = p_sepay_id) then
    raise exception 'SUSPECT_RESOLVED';
  end if;

  v_result := record_bank_transaction(v_suspect.raw);
  -- Không ghi được vì id đã có (không thể xảy ra khi đã khoá theo số tiền, nhưng phòng hờ).
  if v_result = 'duplicate' then raise exception 'SUSPECT_RESOLVED'; end if;
  update bank_transaction_suspects
     set resolution = 'accepted', resolved_at = now(), resolved_by = p_admin_id,
         admin_note = v_note
   where sepay_id = p_sepay_id;
  return v_result;
end $$;


-- "Bỏ qua": đúng là trùng → đánh dấu đã xử lý, lý do bắt buộc, lưu admin đã bấm.
create function dismiss_suspect_transaction(p_sepay_id bigint, p_admin_id uuid, p_note text)
returns bank_transaction_suspects
language plpgsql security definer set search_path = public as $$
declare
  v_note    text := nullif(btrim(p_note), '');
  v_suspect bank_transaction_suspects%rowtype;
begin
  if v_note is null then raise exception 'NOTE_REQUIRED'; end if;
  select * into v_suspect from bank_transaction_suspects where sepay_id = p_sepay_id for update;
  if not found then raise exception 'SUSPECT_NOT_FOUND'; end if;
  if v_suspect.resolution is not null then raise exception 'SUSPECT_RESOLVED'; end if;

  update bank_transaction_suspects
     set resolution = 'dismissed', resolved_at = now(), resolved_by = p_admin_id,
         admin_note = v_note
   where sepay_id = p_sepay_id
  returning * into v_suspect;
  return v_suspect;
end $$;


-- Supabase mặc định cấp quyền gọi hàm mới cho service_role: thu lại, vì hàm này bỏ qua chặn trùng.
revoke execute on function record_bank_transaction(jsonb)
  from public, anon, authenticated, service_role;
revoke execute on function apply_bank_transaction(jsonb) from public, anon, authenticated;
revoke execute on function accept_suspect_transaction(bigint, uuid, text)
  from public, anon, authenticated;
revoke execute on function dismiss_suspect_transaction(bigint, uuid, text)
  from public, anon, authenticated;
grant  execute on function apply_bank_transaction(jsonb) to service_role;
grant  execute on function accept_suspect_transaction(bigint, uuid, text) to service_role;
grant  execute on function dismiss_suspect_transaction(bigint, uuid, text) to service_role;
