-- =====================================================================
-- 016_order_item_swap.sql  --  Phase 11: quán báo hết món, admin đổi món trên đơn
--
-- Baro chốt 30/11/2026: admin đổi luôn rồi báo người đặt (không cần xác nhận); KHÔNG tính chênh
-- lệch giá (tiền đơn giữ nguyên, dòng sau khi đổi giữ giá người đặt đã trả); món thay lấy từ thực
-- đơn hôm nay hoặc từ danh mục món (món ngoài thực đơn được thêm ẩn vào thực đơn của ngày đó).
-- Ghi qua Worker (service role) với admin id lấy từ JWT, như mọi thao tác admin khác.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. order_items: mỗi dòng có id riêng
--    Một đơn có thể có hai dòng cùng món khác giá: VD đặt sẵn Gà 42K, rồi Cá 45K hết được đổi sang
--    Gà mà vẫn giữ giá 45K. Khoá (order_id, menu_item_id) cũ không chứa được hai dòng đó.
--    create_order gom món theo menu_item_id trước khi ghi nên không dựa vào khoá cũ.
-- ---------------------------------------------------------------------
alter table order_items add column id bigint generated always as identity;
alter table order_items drop constraint order_items_pkey;
alter table order_items add constraint order_items_pkey primary key (id);
create index order_items_order_id_idx on order_items (order_id);

-- Dòng đã đổi: tên món gốc lúc đặt, lời nhắn cho người đặt, lúc đổi, admin đổi.
alter table order_items
  add column swapped_from text,
  add column swap_note    text check (char_length(swap_note) <= 200),
  add column swapped_at   timestamptz,
  add column swapped_by   uuid references profiles on delete set null,
  add constraint order_items_swap_complete check ((swapped_from is null) = (swapped_at is null));
create index order_items_swapped_by_idx on order_items (swapped_by) where swapped_by is not null;

-- Lần cuối admin đổi món của đơn: cập nhật cột này để Realtime (bảng orders) báo người đặt và
-- trang admin tải lại đơn.
alter table orders add column items_changed_at timestamptz;

-- Món trong danh mục được thêm vào thực đơn chỉ để đổi món: không bán, trang chủ không hiện
-- (khác món admin tạm tắt, vẫn hiện "Hết rồi").
alter table daily_menu_items add column added_by_swap boolean not null default false;


-- ---------------------------------------------------------------------
-- 2. Trả suất theo tổng từng món
--    UPDATE ... FROM chỉ cập nhật mỗi dòng đích một lần: đơn có hai dòng cùng món thì bản cũ chỉ trả
--    suất của một dòng. Gom theo món trước khi trừ.
-- ---------------------------------------------------------------------
create or replace function release_quota(p_order_id uuid) returns void
language sql set search_path = public, pg_temp as $$
  update daily_menu_items mi
     set taken = mi.taken - s.qty
    from (select menu_item_id, sum(qty)::int as qty
            from order_items
           where order_id = p_order_id
           group by menu_item_id) s
   where s.menu_item_id = mi.id;
$$;


-- ---------------------------------------------------------------------
-- 3. Admin đổi món trên một dòng của đơn
--    p_to_menu_item_id: món trong thực đơn của ngày đó.  p_to_dish_id: món trong danh mục; chưa có
--    trong thực đơn ngày đó thì thêm vào ở dạng ẩn (is_available = false, giá mặc định của món) để
--    người khác không đặt được. Truyền đúng một trong hai.
--    Đổi được một phần số suất của dòng. Tổng tiền đơn giữ nguyên. Quán đã xác nhận làm được nên không
--    chặn theo quota: món thay hết suất thì nới quota cho vừa.
-- ---------------------------------------------------------------------
create function admin_swap_order_item(
  p_admin_id uuid,
  p_order_id uuid,
  p_order_item_id bigint,
  p_qty int,
  p_to_menu_item_id bigint default null,
  p_to_dish_id bigint default null,
  p_note text default null
) returns orders
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_order   orders%rowtype;
  v_line    order_items%rowtype;
  v_menu    daily_menus%rowtype;
  v_target  daily_menu_items%rowtype;
  v_dish    dishes%rowtype;
  v_to_name text;
  v_origin  text;
  v_note    text := nullif(btrim(p_note), '');
begin
  if not exists (select 1 from profiles where id = p_admin_id and role = 'admin') then
    raise exception 'FORBIDDEN';
  end if;
  if (p_to_menu_item_id is null) = (p_to_dish_id is null) then
    raise exception 'SWAP_TARGET_NOT_FOUND';
  end if;

  -- Khoá đơn trước, rồi mới đọc dòng: hai admin đổi cùng lúc thì người sau thấy số suất mới.
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into v_line from order_items where id = p_order_item_id and order_id = p_order_id;
  if not found then raise exception 'ORDER_ITEM_NOT_FOUND'; end if;

  if v_order.status not in ('pending_payment', 'paid') then
    raise exception 'ORDER_NOT_SWAPPABLE';
  end if;
  select * into v_menu from daily_menus where id = v_order.menu_id;
  if v_menu.delivered_at is not null then raise exception 'MENU_ALREADY_DELIVERED'; end if;
  if p_qty is null or p_qty < 1 or p_qty > v_line.qty then raise exception 'INVALID_QTY'; end if;

  -- Món thay
  if p_to_menu_item_id is not null then
    select * into v_target from daily_menu_items
     where id = p_to_menu_item_id and menu_id = v_order.menu_id;
    if not found then raise exception 'SWAP_TARGET_NOT_FOUND'; end if;
  else
    select * into v_dish from dishes where id = p_to_dish_id and not is_archived;
    if not found then raise exception 'SWAP_TARGET_NOT_FOUND'; end if;
    -- Hai admin cùng thêm một món: người sau dùng luôn dòng người trước vừa thêm.
    insert into daily_menu_items (menu_id, dish_id, price, quota, is_available, sort, added_by_swap)
    values (v_order.menu_id, v_dish.id, v_dish.default_price, null, false,
            coalesce((select max(sort) + 1 from daily_menu_items where menu_id = v_order.menu_id), 0),
            true)
    on conflict (menu_id, dish_id) do nothing;
    select * into v_target from daily_menu_items
     where menu_id = v_order.menu_id and dish_id = v_dish.id;
  end if;
  if v_target.id = v_line.menu_item_id then raise exception 'SWAP_SAME_DISH'; end if;
  select name into v_to_name from dishes where id = v_target.dish_id;

  -- Khoá hai dòng món theo thứ tự id: hai admin đổi ngược chiều (A→B và B→A) cùng lúc không
  -- chờ nhau mãi (deadlock).
  perform 1 from daily_menu_items
   where id in (v_line.menu_item_id, v_target.id)
   order by id
     for update;

  -- Chuyển suất đang giữ sang món thay (nới quota của món thay nếu cần).
  update daily_menu_items set taken = taken - p_qty where id = v_line.menu_item_id;
  update daily_menu_items
     set taken = taken + p_qty,
         quota = case when quota is not null and taken + p_qty > quota then taken + p_qty else quota end
   where id = v_target.id;

  -- Tên món gốc lúc đặt (đổi nhiều lần vẫn nhớ món đầu tiên). Đổi về đúng món gốc thì hết "đã đổi".
  v_origin := coalesce(v_line.swapped_from, v_line.dish_name);
  if v_origin = v_to_name then v_origin := null; end if;

  if p_qty = v_line.qty then
    delete from order_items where id = v_line.id;
  else
    update order_items set qty = qty - p_qty where id = v_line.id;
  end if;

  -- Gộp vào dòng sẵn có cùng món, cùng giá, cùng món gốc; không có thì thêm dòng mới giữ giá cũ.
  if v_origin is null then
    update order_items set qty = qty + p_qty
     where order_id = v_order.id and menu_item_id = v_target.id
       and unit_price = v_line.unit_price and swapped_from is null;
  else
    update order_items
       set qty = qty + p_qty, swap_note = coalesce(v_note, swap_note),
           swapped_at = now(), swapped_by = p_admin_id
     where order_id = v_order.id and menu_item_id = v_target.id
       and unit_price = v_line.unit_price and swapped_from = v_origin;
  end if;
  if not found then
    insert into order_items (order_id, menu_item_id, dish_name, unit_price, qty,
                             swapped_from, swap_note, swapped_at, swapped_by)
    values (v_order.id, v_target.id, v_to_name, v_line.unit_price, p_qty,
            v_origin,
            case when v_origin is null then null else v_note end,
            case when v_origin is null then null else now() end,
            case when v_origin is null then null else p_admin_id end);
  end if;

  update orders set items_changed_at = now() where id = v_order.id returning * into v_order;
  return v_order;
end $$;

revoke execute on function admin_swap_order_item(uuid, uuid, bigint, int, bigint, bigint, text)
  from public, anon, authenticated;
grant  execute on function admin_swap_order_item(uuid, uuid, bigint, int, bigint, bigint, text)
  to service_role;
