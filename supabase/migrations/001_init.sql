-- =====================================================================
-- 001_init.sql — Web đặt cơm trưa (Supabase Postgres)
--
-- Nguyên tắc:
--   • Trình duyệt chỉ ĐỌC trực tiếp từ Supabase (có RLS).
--   • Mọi thao tác GHI của người dùng (đặt, hủy) đi qua Worker → gọi RPC
--     bằng service role. Người dùng không tự gọi được các RPC này.
--   • Admin sửa menu / món / cài đặt trực tiếp (RLS kiểm tra is_admin()).
--   • Mọi mốc "ngày" và "giờ chốt" tính theo giờ Việt Nam.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------
create type user_role     as enum ('user', 'admin');
create type menu_status   as enum ('draft', 'published', 'closed');
create type order_status  as enum ('pending_payment', 'paid', 'expired', 'cancelled');
create type refund_reason as enum (
  'user_cancel',        -- người dùng hủy trước giờ chốt
  'admin_cancel',       -- admin hủy (VD quán báo hết món)
  'late_payment',       -- tiền về sau khi đơn đã hết hạn / bị hủy
  'duplicate_payment',  -- đơn đã trả rồi còn chuyển thêm
  'overpaid',           -- chuyển thừa
  'underpaid_expired',  -- chuyển thiếu, tới hạn chưa đủ → hoàn phần đã chuyển
  'manual'              -- admin tự tạo (VD giao dịch không khớp đơn nào)
);
create type refund_status as enum ('pending', 'done');


-- ---------------------------------------------------------------------
-- 1. Người dùng (tự tạo khi đăng nhập Google lần đầu)
-- ---------------------------------------------------------------------
create table profiles (
  id                  uuid primary key references auth.users on delete cascade,
  email               text not null unique,
  full_name           text not null,
  role                user_role not null default 'user',
  -- Thông tin nhận hoàn tiền: lưu 1 lần, dùng lại
  refund_bank_code    text,            -- mã ngân hàng VietQR, VD 'MB', 'VCB'
  refund_account_no   text,
  refund_account_name text,
  created_at          timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 2. Cài đặt (đúng 1 dòng)
-- ---------------------------------------------------------------------
create table settings (
  id                  boolean primary key default true check (id),  -- ép chỉ 1 dòng
  is_open             boolean  not null default true,                -- công tắc tổng
  cutoff_time         time     not null default '10:00',
  payment_window      interval not null default '15 minutes',
  max_qty_per_order   int      not null default 10 check (max_qty_per_order > 0),
  max_orders_per_day  int      not null default 5  check (max_orders_per_day > 0),
  delivery_place      text     not null default '',
  delivery_time       time,
  bank_code           text     not null default '',                  -- TK nhận tiền (hiện trên QR)
  bank_account_no     text     not null default '',
  bank_account_name   text     not null default '',
  updated_at          timestamptz not null default now()
);
insert into settings default values;


-- ---------------------------------------------------------------------
-- 3. Thư viện món (nhập 1 lần, dùng lại mỗi ngày)
-- ---------------------------------------------------------------------
create table dishes (
  id            bigint generated always as identity primary key,
  name          text not null unique,
  default_price int  not null check (default_price > 0),
  is_archived   boolean not null default false,
  created_at    timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 4. Menu theo ngày
-- ---------------------------------------------------------------------
create table daily_menus (
  id           bigint generated always as identity primary key,
  menu_date    date not null unique,
  status       menu_status not null default 'draft',
  closes_at    timestamptz not null,   -- tự tính = menu_date + cutoff_time (giờ VN)
  published_at timestamptz,
  closed_at    timestamptz,
  delivered_at timestamptz,            -- admin bấm "Cơm đã tới"
  created_at   timestamptz not null default now()
);

create table daily_menu_items (
  id           bigint generated always as identity primary key,
  menu_id      bigint not null references daily_menus on delete cascade,
  dish_id      bigint not null references dishes,
  price        int  not null check (price > 0),          -- giá riêng của ngày này
  quota        int  check (quota is null or quota >= 0), -- null = không giới hạn suất
  taken        int  not null default 0 check (taken >= 0),  -- suất đang giữ (chờ trả + đã trả)
  is_available boolean not null default true,
  sort         int  not null default 0,
  unique (menu_id, dish_id),
  check (quota is null or taken <= quota)                -- DB tự chặn bán vượt suất
);


-- ---------------------------------------------------------------------
-- 5. Đơn hàng
-- ---------------------------------------------------------------------
create table orders (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,                 -- nội dung CK, VD CMA7K2Q9
  user_id            uuid not null references profiles,
  menu_id            bigint not null references daily_menus,
  status             order_status not null default 'pending_payment',
  total              int  not null default 0 check (total >= 0),
  paid_amount        int  not null default 0 check (paid_amount >= 0),
  note               text,                                 -- VD "đặt hộ Lan, Minh"
  idempotency_key    text not null,                        -- chống double-click
  payment_expires_at timestamptz not null,
  paid_at            timestamptz,
  cancelled_at       timestamptz,
  cancelled_by       text check (cancelled_by in ('user', 'admin', 'system')),
  cancel_note        text,
  created_at         timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
-- Mỗi người tối đa 1 đơn đang chờ thanh toán
create unique index one_pending_order_per_user on orders (user_id) where status = 'pending_payment';
create index orders_menu_status_idx   on orders (menu_id, status);
create index orders_pending_due_idx   on orders (payment_expires_at) where status = 'pending_payment';

create table order_items (
  order_id     uuid   not null references orders on delete cascade,
  menu_item_id bigint not null references daily_menu_items,
  dish_name    text   not null,  -- snapshot tên lúc đặt
  unit_price   int    not null,  -- snapshot giá lúc đặt (sửa giá sau không ảnh hưởng)
  qty          int    not null check (qty > 0),
  primary key (order_id, menu_item_id)
);


-- ---------------------------------------------------------------------
-- 6. Giao dịch ngân hàng (SePay webhook / cron đối soát)
-- ---------------------------------------------------------------------
create table bank_transactions (
  sepay_id         bigint primary key,       -- chống xử lý trùng
  order_id         uuid references orders,
  code             text,
  content          text,
  amount           int not null,
  transaction_date timestamptz,
  reference_code   text,
  match_status     text not null,  -- matched | underpaid | late_payment | duplicate_payment | no_order
  raw              jsonb not null, -- payload gốc để đối chiếu
  created_at       timestamptz not null default now()
);
create index bank_tx_match_idx on bank_transactions (match_status);


-- ---------------------------------------------------------------------
-- 7. Hoàn tiền (admin chuyển khoản tay rồi bấm "Đã hoàn")
-- ---------------------------------------------------------------------
create table refunds (
  id                  bigint generated always as identity primary key,
  order_id            uuid references orders,
  bank_transaction_id bigint references bank_transactions,
  user_id             uuid references profiles,
  amount              int not null check (amount > 0),
  reason              refund_reason not null,
  status              refund_status not null default 'pending',
  to_bank_code        text,   -- snapshot thông tin nhận tại thời điểm tạo
  to_account_no       text,
  to_account_name     text,
  note                text,
  done_at             timestamptz,
  created_at          timestamptz not null default now()
);
create index refunds_status_idx on refunds (status);


-- ---------------------------------------------------------------------
-- 8. View tổng hợp cho tab "Gửi quán" (theo món, chỉ đơn đã trả)
-- ---------------------------------------------------------------------
create view menu_item_summary with (security_invoker = true) as
select o.menu_id, oi.menu_item_id, oi.dish_name, sum(oi.qty)::int as qty
from order_items oi
join orders o on o.id = oi.order_id
where o.status = 'paid'
group by o.menu_id, oi.menu_item_id, oi.dish_name;


-- =====================================================================
-- Triggers & helpers
-- =====================================================================

-- Chỉ cho tài khoản @ticketbox.vn đăng ký; tạo profile tự động
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or split_part(lower(new.email), '@', 2) <> 'ticketbox.vn' then
    raise exception 'Chỉ chấp nhận tài khoản @ticketbox.vn';
  end if;
  insert into profiles (id, email, full_name)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'full_name',
             new.raw_user_meta_data->>'name',
             split_part(new.email, '@', 1))
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();


-- Giờ chốt = menu_date + cutoff_time theo giờ VN (nếu admin không tự đặt)
create function set_menu_closes_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.closes_at is null then
    select (new.menu_date + s.cutoff_time) at time zone 'Asia/Ho_Chi_Minh'
      into new.closes_at
      from settings s;
  end if;
  return new;
end $$;

create trigger trg_menu_closes_at
  before insert on daily_menus
  for each row execute function set_menu_closes_at();


create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;


-- Mã đơn: CM + 6 ký tự, bỏ O/0/I/1 cho khỏi gõ nhầm
create function gen_order_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v text := 'CM';
begin
  for i in 1..6 loop
    v := v || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return v;
end $$;


-- Trả suất của một đơn về menu
create function release_quota(p_order_id uuid) returns void
language sql set search_path = public as $$
  update daily_menu_items mi
     set taken = mi.taken - oi.qty
    from order_items oi
   where oi.order_id = p_order_id
     and oi.menu_item_id = mi.id;
$$;


-- Tạo yêu cầu hoàn tiền, chụp lại thông tin nhận từ profile
create function queue_refund(
  p_order_id uuid, p_user_id uuid, p_amount int,
  p_reason refund_reason, p_tx bigint default null, p_note text default null
) returns void
language sql set search_path = public as $$
  insert into refunds (order_id, user_id, bank_transaction_id, amount, reason, note,
                       to_bank_code, to_account_no, to_account_name)
  select p_order_id, p_user_id, p_tx, p_amount, p_reason, p_note,
         pr.refund_bank_code, pr.refund_account_no, pr.refund_account_name
    from (select 1) one
    left join profiles pr on pr.id = p_user_id
   where p_amount > 0;
$$;


-- =====================================================================
-- RPC: đặt đơn  (Worker gọi, sau khi đã verify JWT + rate limit)
--   p_items: [{"menu_item_id": 12, "qty": 2}, ...]
--   Lỗi trả về dạng mã: SHOP_CLOSED, MENU_NOT_OPEN, INVALID_QTY,
--   TOO_MANY_ORDERS, HAS_PENDING_ORDER, SOLD_OUT:<menu_item_id>
-- =====================================================================
create function create_order(
  p_user_id uuid, p_menu_id bigint, p_items jsonb, p_note text, p_idem text
) returns orders
language plpgsql security definer set search_path = public as $$
declare
  s            settings%rowtype;
  m            daily_menus%rowtype;
  v_order      orders%rowtype;
  v_mi         daily_menu_items%rowtype;
  v_item       record;
  v_qty_sum    int;
  v_total      int := 0;
  v_constraint text;
begin
  -- 0. Cùng idempotency key → trả lại đơn cũ (double-click, retry)
  select * into v_order from orders where user_id = p_user_id and idempotency_key = p_idem;
  if found then return v_order; end if;

  select * into s from settings;
  if not s.is_open then raise exception 'SHOP_CLOSED'; end if;

  select * into m from daily_menus where id = p_menu_id;
  if not found or m.status <> 'published' or now() >= m.closes_at then
    raise exception 'MENU_NOT_OPEN';
  end if;

  select coalesce(sum((x->>'qty')::int), 0) into v_qty_sum
    from jsonb_array_elements(p_items) x;
  if v_qty_sum < 1 or v_qty_sum > s.max_qty_per_order then
    raise exception 'INVALID_QTY';
  end if;

  if (select count(*) from orders
       where user_id = p_user_id and menu_id = p_menu_id
         and status in ('pending_payment', 'paid')) >= s.max_orders_per_day then
    raise exception 'TOO_MANY_ORDERS';
  end if;

  -- 1. Tạo đơn (sinh lại code nếu trùng)
  loop
    begin
      insert into orders (code, user_id, menu_id, note, idempotency_key, payment_expires_at)
      values (gen_order_code(), p_user_id, p_menu_id, nullif(trim(p_note), ''), p_idem,
              least(now() + s.payment_window, m.closes_at))
      returning * into v_order;
      exit;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'one_pending_order_per_user' then
        raise exception 'HAS_PENDING_ORDER';
      elsif v_constraint = 'orders_user_id_idempotency_key_key' then
        select * into v_order from orders where user_id = p_user_id and idempotency_key = p_idem;
        return v_order;
      elsif v_constraint <> 'orders_code_key' then
        raise;
      end if;
      -- trùng code → vòng lại sinh code mới
    end;
  end loop;

  -- 2. Giữ suất từng món (atomic: hết suất thì UPDATE không khớp dòng nào)
  for v_item in
    select (x->>'menu_item_id')::bigint as id, sum((x->>'qty')::int)::int as qty
      from jsonb_array_elements(p_items) x
     group by 1
  loop
    if v_item.qty < 1 then raise exception 'INVALID_QTY'; end if;

    update daily_menu_items
       set taken = taken + v_item.qty
     where id = v_item.id
       and menu_id = p_menu_id
       and is_available
       and (quota is null or taken + v_item.qty <= quota)
    returning * into v_mi;
    if not found then raise exception 'SOLD_OUT:%', v_item.id; end if;

    insert into order_items (order_id, menu_item_id, dish_name, unit_price, qty)
    select v_order.id, v_mi.id, d.name, v_mi.price, v_item.qty
      from dishes d where d.id = v_mi.dish_id;

    v_total := v_total + v_mi.price * v_item.qty;
  end loop;

  update orders set total = v_total where id = v_order.id returning * into v_order;
  return v_order;
end $$;


-- =====================================================================
-- RPC: hủy đơn
-- =====================================================================
create function do_cancel(p_order_id uuid, p_by text, p_note text) returns orders
language plpgsql set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if v_order.status not in ('pending_payment', 'paid') then
    raise exception 'NOT_CANCELLABLE';
  end if;

  perform queue_refund(v_order.id, v_order.user_id, v_order.paid_amount,
                       case when p_by = 'admin' then 'admin_cancel' else 'user_cancel' end::refund_reason);
  perform release_quota(v_order.id);

  update orders
     set status = 'cancelled', cancelled_at = now(), cancelled_by = p_by, cancel_note = p_note
   where id = v_order.id
  returning * into v_order;
  return v_order;
end $$;

-- Người dùng hủy: chỉ đơn của mình, trước giờ chốt.
-- Đã trả tiền thì phải có sẵn thông tin nhận hoàn trong profile.
create function cancel_order(p_user_id uuid, p_order_id uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select o.* into v_order
    from orders o join daily_menus m on m.id = o.menu_id
   where o.id = p_order_id and o.user_id = p_user_id and now() < m.closes_at;
  if not found then raise exception 'NOT_CANCELLABLE'; end if;

  if v_order.paid_amount > 0
     and (select refund_account_no from profiles where id = p_user_id) is null then
    raise exception 'NEED_REFUND_ACCOUNT';
  end if;

  return do_cancel(p_order_id, 'user', null);
end $$;

-- Admin hủy: bất kỳ lúc nào (VD quán báo hết món sau khi chốt)
create function admin_cancel_order(p_order_id uuid, p_note text) returns orders
language plpgsql security definer set search_path = public as $$
begin
  return do_cancel(p_order_id, 'admin', p_note);
end $$;


-- =====================================================================
-- RPC: ghi nhận tiền vào (SePay webhook / cron đối soát / admin gán tay)
-- =====================================================================
create function apply_payment(p_order_id uuid, p_amount int, p_tx bigint) returns text
language plpgsql set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;

  if v_order.status in ('expired', 'cancelled') then
    perform queue_refund(v_order.id, v_order.user_id, p_amount, 'late_payment', p_tx);
    return 'late_payment';
  elsif v_order.status = 'paid' then
    perform queue_refund(v_order.id, v_order.user_id, p_amount, 'duplicate_payment', p_tx);
    return 'duplicate_payment';
  end if;

  update orders set paid_amount = paid_amount + p_amount
   where id = v_order.id returning * into v_order;

  if v_order.paid_amount < v_order.total then
    return 'underpaid';
  end if;

  update orders set status = 'paid', paid_at = now() where id = v_order.id;
  perform queue_refund(v_order.id, v_order.user_id,
                       v_order.paid_amount - v_order.total, 'overpaid', p_tx);
  return 'matched';
end $$;

create function apply_bank_transaction(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id     bigint := (p->>'id')::bigint;
  v_amount int    := (p->>'transferAmount')::int;
  v_code   text   := coalesce(nullif(upper(p->>'code'), ''),
                              substring(upper(p->>'content') from 'CM[A-Z0-9]{6}'));
  v_order_id uuid;
  v_result   text;
begin
  -- Idempotent: SePay gửi lại cùng id thì bỏ qua
  insert into bank_transactions (sepay_id, code, content, amount, transaction_date,
                                 reference_code, match_status, raw)
  values (v_id, v_code, p->>'content', v_amount,
          ((p->>'transactionDate') || '+07')::timestamptz,   -- SePay gửi giờ VN, không kèm múi giờ
          p->>'referenceCode', 'processing', p)
  on conflict (sepay_id) do nothing;
  if not found then return 'duplicate'; end if;

  select id into v_order_id from orders where code = v_code;
  if v_order_id is null then
    v_result := 'no_order';   -- hiện ở tab "Giao dịch chưa khớp" để admin gán tay
  else
    v_result := apply_payment(v_order_id, v_amount, v_id);
  end if;

  update bank_transactions set order_id = v_order_id, match_status = v_result
   where sepay_id = v_id;
  return v_result;
end $$;

-- Admin gán tay giao dịch "chưa khớp" vào một đơn
create function admin_assign_transaction(p_sepay_id bigint, p_order_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_tx       bank_transactions%rowtype;
  v_order_id uuid;
  v_result   text;
begin
  select * into v_tx from bank_transactions where sepay_id = p_sepay_id for update;
  if not found or v_tx.match_status <> 'no_order' then raise exception 'TX_NOT_ASSIGNABLE'; end if;

  select id into v_order_id from orders where code = upper(p_order_code);
  if v_order_id is null then raise exception 'ORDER_NOT_FOUND'; end if;

  v_result := apply_payment(v_order_id, v_tx.amount, v_tx.sepay_id);
  update bank_transactions set order_id = v_order_id, match_status = v_result
   where sepay_id = p_sepay_id;
  return v_result;
end $$;


-- =====================================================================
-- RPC cho cron (Worker chạy mỗi 5 phút)
-- =====================================================================

-- Đơn quá hạn thanh toán → expired, trả suất, hoàn phần đã chuyển thiếu (nếu có)
create function expire_overdue_orders() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_count int := 0;
begin
  for v_order in
    select * from orders
     where status = 'pending_payment' and payment_expires_at <= now()
       for update skip locked
  loop
    perform release_quota(v_order.id);
    perform queue_refund(v_order.id, v_order.user_id, v_order.paid_amount, 'underpaid_expired');
    update orders set status = 'expired', cancelled_by = 'system' where id = v_order.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Menu tới giờ chốt → closed. Trả về các menu vừa đóng để Worker đăng Discord.
create function close_due_menus() returns setof daily_menus
language plpgsql security definer set search_path = public as $$
begin
  perform expire_overdue_orders();
  return query
    update daily_menus
       set status = 'closed', closed_at = now()
     where status = 'published' and closes_at <= now()
    returning *;
end $$;


-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table profiles          enable row level security;
alter table settings          enable row level security;
alter table dishes            enable row level security;
alter table daily_menus       enable row level security;
alter table daily_menu_items  enable row level security;
alter table orders            enable row level security;
alter table order_items       enable row level security;
alter table bank_transactions enable row level security;
alter table refunds           enable row level security;

-- Mọi thứ đều cần đăng nhập → anon không đọc được gì
revoke all on all tables in schema public from anon;

-- profiles: xem của mình (admin xem tất cả); chỉ được sửa thông tin nhận hoàn
create policy profiles_select on profiles for select to authenticated
  using (id = auth.uid() or is_admin());
create policy profiles_update_self on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from authenticated;
grant update (refund_bank_code, refund_account_no, refund_account_name) on profiles to authenticated;

-- settings, dishes: ai đăng nhập cũng đọc được; admin sửa
create policy settings_select on settings for select to authenticated using (true);
create policy settings_admin  on settings for all    to authenticated using (is_admin()) with check (is_admin());
create policy dishes_select   on dishes   for select to authenticated using (true);
create policy dishes_admin    on dishes   for all    to authenticated using (is_admin()) with check (is_admin());

-- Menu: người dùng chỉ thấy menu đã publish/đã chốt; admin thấy cả nháp
create policy menus_select on daily_menus for select to authenticated
  using (status <> 'draft' or is_admin());
create policy menus_admin  on daily_menus for all to authenticated
  using (is_admin()) with check (is_admin());

create policy menu_items_select on daily_menu_items for select to authenticated
  using (is_admin() or exists (
    select 1 from daily_menus m where m.id = menu_id and m.status <> 'draft'));
create policy menu_items_admin  on daily_menu_items for all to authenticated
  using (is_admin()) with check (is_admin());

-- Đơn: chỉ đọc (ghi qua RPC). Xem đơn của mình; admin xem tất cả
create policy orders_select on orders for select to authenticated
  using (user_id = auth.uid() or is_admin());
create policy order_items_select on order_items for select to authenticated
  using (is_admin() or exists (
    select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));

-- Giao dịch ngân hàng: chỉ admin
create policy bank_tx_admin on bank_transactions for select to authenticated
  using (is_admin());

-- Hoàn tiền: xem của mình; admin xem/tạo/sửa (bấm "Đã hoàn")
create policy refunds_select on refunds for select to authenticated
  using (user_id = auth.uid() or is_admin());
create policy refunds_admin  on refunds for all to authenticated
  using (is_admin()) with check (is_admin());


-- =====================================================================
-- Quyền gọi function
-- =====================================================================
revoke execute on all functions in schema public from public, anon, authenticated;
grant  execute on function is_admin() to authenticated;   -- RLS cần
grant  execute on all functions in schema public to service_role;


-- =====================================================================
-- Realtime cho trang admin (đơn mới hiện ngay)
-- =====================================================================
alter publication supabase_realtime add table orders;
