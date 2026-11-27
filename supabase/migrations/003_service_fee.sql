-- =====================================================================
-- 003_service_fee.sql — Phí dịch vụ cố định cho mỗi đơn (bù phí SePay)
--   • settings.service_fee: admin chỉnh trong Cài đặt, mặc định 0đ (= chưa thu phí).
--   • orders.service_fee: chụp lại phí lúc tạo đơn; đổi cài đặt sau không ảnh hưởng đơn cũ.
--   • orders.total = tiền món + service_fee. Hủy/hoàn tiền hoàn theo paid_amount (gồm cả phí).
-- =====================================================================

alter table settings add column service_fee int not null default 0 check (service_fee >= 0);
alter table orders   add column service_fee int not null default 0 check (service_fee >= 0);

create or replace function create_order(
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

  -- Cộng phí dịch vụ (chụp lại theo cài đặt lúc đặt)
  update orders set service_fee = s.service_fee, total = v_total + s.service_fee
   where id = v_order.id returning * into v_order;
  return v_order;
end $$;

-- create or replace giữ nguyên quyền cũ; khai báo lại cho chắc
revoke execute on function create_order(uuid, bigint, jsonb, text, text) from public, anon, authenticated;
grant  execute on function create_order(uuid, bigint, jsonb, text, text) to service_role;
