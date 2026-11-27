-- =====================================================================
-- 004_public_menu.sql — Khách CHƯA đăng nhập vẫn xem được mâm cơm
--   • anon đọc menu đã publish/đã chốt, món trong menu đó, tên món.
--   • anon chỉ đọc vài cột công khai của settings (không lộ số tài khoản).
--   • Đặt món, đơn hàng, giao dịch, hoàn tiền: vẫn bắt buộc đăng nhập.
-- =====================================================================

grant select on dishes, daily_menus, daily_menu_items to anon;

create policy menus_select_anon on daily_menus for select to anon
  using (status <> 'draft');

create policy menu_items_select_anon on daily_menu_items for select to anon
  using (exists (select 1 from daily_menus m where m.id = menu_id and m.status <> 'draft'));

create policy dishes_select_anon on dishes for select to anon
  using (exists (
    select 1 from daily_menu_items mi
    join daily_menus m on m.id = mi.menu_id
    where mi.dish_id = dishes.id and m.status <> 'draft'));

-- settings: chỉ cấp quyền đọc các cột công khai (FE của khách phải select đúng các cột này)
grant select (is_open, cutoff_time, payment_window, max_qty_per_order, max_orders_per_day,
              service_fee, delivery_time) on settings to anon;
create policy settings_select_anon on settings for select to anon using (true);
