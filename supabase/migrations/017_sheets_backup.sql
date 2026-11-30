-- =====================================================================
-- 017_sheets_backup.sql  --  Phase 12: sao lưu ra Google Sheet mỗi ngày (chỉ sao lưu, DB giữ nguyên)
--
-- Baro chốt 30/11/2026: Worker tự ghi vào Sheet bằng service account Google; Sheet có đơn (mỗi món
-- một dòng), giao dịch ngân hàng (bỏ payload gốc), hoàn tiền (STK chỉ hiện 4 số cuối) và một dòng
-- tình trạng mỗi ngày (dung lượng DB, gói Free giới hạn 500 MB).
-- Các hàm dưới đây chỉ đọc; chỉ Worker (service role) gọi được. Giờ và ngày theo giờ Việt Nam.
-- =====================================================================

-- Ngày cuối cùng đã ghi sang Sheet của từng loại: lỡ một đêm thì đêm sau ghi bù.
create table sheet_backups (
  kind       text primary key check (kind in ('orders', 'transactions', 'refunds', 'health')),
  last_date  date not null,
  updated_at timestamptz not null default now()
);
-- Không policy, không grant cho anon/authenticated (migration 015): chỉ service role đọc ghi.
alter table sheet_backups enable row level security;

-- App chạy thật từ 27/11/2026: bắt đầu ghi từ ngày đó.
insert into sheet_backups (kind, last_date) values
  ('orders', '2026-11-26'), ('transactions', '2026-11-26'),
  ('refunds', '2026-11-26'), ('health', '2026-11-29')
on conflict (kind) do nothing;


-- Đơn của menu ngày p_date, mỗi món một dòng.
create function sheet_order_rows(p_date date)
returns table (
  menu_date      date,
  order_code     text,
  customer_name  text,
  customer_email text,
  dish_name      text,
  qty            int,
  unit_price     int,
  swapped_from   text,
  service_fee    int,
  order_total    int,
  paid_amount    int,
  status         text,
  is_simulated   boolean,
  created_at     text,
  paid_at        text,
  note           text,
  cancelled_by   text,
  cancel_note    text
)
language sql stable set search_path = public, pg_temp as $$
  select m.menu_date, o.code, p.full_name, p.email,
         oi.dish_name, oi.qty, oi.unit_price, oi.swapped_from,
         o.service_fee, o.total, o.paid_amount, o.status::text,
         exists (select 1 from bank_transactions t where t.order_id = o.id and t.sepay_id < 0),
         to_char(o.created_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'),
         to_char(o.paid_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'),
         o.note, o.cancelled_by, o.cancel_note
    from orders o
    join daily_menus m on m.id = o.menu_id
    join profiles p on p.id = o.user_id
    join order_items oi on oi.order_id = o.id
   where m.menu_date = p_date
   order by o.created_at, o.code, oi.id;
$$;

-- Giao dịch ngân hàng có giờ ngân hàng trong ngày p_date. Không có payload gốc của SePay.
create function sheet_transaction_rows(p_date date)
returns table (
  transaction_at text,
  sepay_id       bigint,
  amount         int,
  content        text,
  reference_code text,
  order_code     text,
  match_status   text,
  admin_note     text,
  is_simulated   boolean
)
language sql stable set search_path = public, pg_temp as $$
  select to_char(t.transaction_date at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'),
         t.sepay_id, t.amount, t.content, t.reference_code, o.code, t.match_status, t.admin_note,
         t.sepay_id < 0
    from bank_transactions t
    left join orders o on o.id = t.order_id
   where (t.transaction_date at time zone 'Asia/Ho_Chi_Minh')::date = p_date
   order by t.transaction_date, t.sepay_id;
$$;

-- Khoản hoàn đã chuyển xong trong ngày p_date (trạng thái cuối). Số tài khoản chỉ còn 4 số cuối.
create function sheet_refund_rows(p_date date)
returns table (
  done_at          text,
  created_at       text,
  order_code       text,
  customer_name    text,
  amount           int,
  reason           text,
  bank_code        text,
  account_no_last4 text,
  account_name     text,
  note             text
)
language sql stable set search_path = public, pg_temp as $$
  select to_char(r.done_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'),
         to_char(r.created_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS'),
         o.code, p.full_name, r.amount, r.reason::text, r.to_bank_code,
         case when r.to_account_no is null then null else '****' || right(r.to_account_no, 4) end,
         r.to_account_name, r.note
    from refunds r
    left join orders o on o.id = r.order_id
    left join profiles p on p.id = r.user_id
   where r.status = 'done'
     and (r.done_at at time zone 'Asia/Ho_Chi_Minh')::date = p_date
   order by r.done_at, r.id;
$$;

-- Dung lượng database (gói Free giới hạn 500 MB), cho dòng tình trạng mỗi ngày.
create function database_size_bytes() returns bigint
language sql stable set search_path = public, pg_temp as $$
  select pg_database_size(current_database());
$$;

-- Ghi nhận đã sao lưu tới ngày p_date (không bao giờ lùi).
create function mark_sheet_backup(p_kind text, p_date date) returns void
language sql set search_path = public, pg_temp as $$
  insert into sheet_backups (kind, last_date) values (p_kind, p_date)
  on conflict (kind) do update
    set last_date = greatest(sheet_backups.last_date, excluded.last_date), updated_at = now();
$$;

revoke execute on function sheet_order_rows(date), sheet_transaction_rows(date),
                           sheet_refund_rows(date), database_size_bytes(),
                           mark_sheet_backup(text, date)
  from public, anon, authenticated;
grant execute on function sheet_order_rows(date), sheet_transaction_rows(date),
                          sheet_refund_rows(date), database_size_bytes(),
                          mark_sheet_backup(text, date)
  to service_role;
