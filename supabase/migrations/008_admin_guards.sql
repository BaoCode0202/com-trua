-- =====================================================================
-- 008_admin_guards.sql — Khoá chặt phần admin ghi trực tiếp (theo review bảo mật Phase 4)
--   • RLS (001) cho admin "for all" trên menu, món, cài đặt; như vậy admin có thể tự đổi trạng thái
--     menu, dời giờ chốt, sửa số suất đang giữ... mà không qua quy tắc của publish_menu (007).
--     Giới hạn bằng quyền theo cột: admin chỉ ghi đúng các cột trang admin cần.
--   • publish_menu: thêm hai điều kiện. Quán đang tắt nhận đơn thì không publish (tránh báo
--     "mâm đã mở" khi không ai đặt được). Món "đang bán" phải còn suất (quota null hoặc > taken).
--   • Trigger trên orders: không tạo được đơn cho menu đã chốt, kể cả khi đua với Chốt sớm.
--   • Quy tắc trang admin nằm ở DB (CLAUDE.md quy tắc 2), không chỉ ở giao diện:
--       - ngày đã qua và menu đã chốt chỉ xem: không thêm, sửa, bỏ món; không tạo menu cho ngày cũ;
--       - chỉ xoá được menu nháp (không "bỏ publish" bằng cách xoá rồi tạo lại);
--       - giới hạn của trang Cài đặt (hạn trả tiền, suất, đơn, phí, tài khoản nhận tiền).
--   Mã lỗi mới: MENU_SHOP_CLOSED, MENU_READ_ONLY (MENU_NOT_DRAFT khi xoá menu không phải nháp).
-- =====================================================================

-- daily_menus: admin chỉ tạo menu nháp cho một ngày (giờ chốt do trigger tính) và xoá menu nháp
-- (menu nháp không bao giờ có đơn). Publish, Chốt sớm, "Cơm đã tới" đi qua Worker (service role).
revoke insert, update on daily_menus from authenticated;
grant insert (menu_date) on daily_menus to authenticated;

-- daily_menu_items: không bao giờ cho sửa `taken` (số suất đang giữ do create_order/hủy/hết hạn quản lý).
revoke insert, update on daily_menu_items from authenticated;
grant insert (menu_id, dish_id, price, quota, is_available, sort) on daily_menu_items to authenticated;
grant update (price, quota, is_available, sort) on daily_menu_items to authenticated;

-- dishes: lưu trữ (is_archived) thay vì xoá.
revoke delete on dishes from authenticated;

-- settings: đúng một dòng; admin chỉ sửa, không thêm, không xoá.
revoke insert, delete on settings from authenticated;


create or replace function publish_menu(p_menu_id bigint) returns daily_menus
language plpgsql security definer set search_path = public as $$
declare m daily_menus%rowtype;
begin
  select * into m from daily_menus where id = p_menu_id for update;
  if not found then raise exception 'MENU_NOT_FOUND'; end if;
  if m.status <> 'draft' then raise exception 'MENU_NOT_DRAFT'; end if;
  if m.closes_at <= now() then raise exception 'MENU_PAST_CUTOFF'; end if;
  if not (select is_open from settings) then raise exception 'MENU_SHOP_CLOSED'; end if;
  if not exists (
    select 1 from daily_menu_items
     where menu_id = m.id and is_available and (quota is null or taken < quota)
  ) then
    raise exception 'MENU_EMPTY';
  end if;

  update daily_menus set status = 'published', published_at = now()
   where id = m.id
  returning * into m;
  return m;
end $$;

revoke execute on function publish_menu(bigint) from public, anon, authenticated;
grant  execute on function publish_menu(bigint) to service_role;


-- Chặn tạo đơn cho menu không còn mở. `for share` xếp hàng với `for update` của close_menu_early:
-- nếu Chốt sớm đã xong thì thấy giờ chốt mới và từ chối; nếu đơn tạo trước thì Chốt sớm chờ đơn
-- ghi xong rồi mới cắt hạn trả tiền của nó. So với `clock_timestamp()` (giờ thật lúc này), không
-- phải `now()` (giờ bắt đầu giao dịch đặt đơn, có thể sớm hơn lúc Chốt sớm xong).
create function guard_order_menu_open() returns trigger
language plpgsql set search_path = public as $$
declare m daily_menus%rowtype;
begin
  select * into m from daily_menus where id = new.menu_id for share;
  if not found or m.status <> 'published' or clock_timestamp() >= m.closes_at then
    raise exception 'MENU_NOT_OPEN';
  end if;
  if new.payment_expires_at > m.closes_at then
    new.payment_expires_at := m.closes_at;
  end if;
  return new;
end $$;

revoke execute on function guard_order_menu_open() from public, anon, authenticated;

create trigger trg_order_menu_open
  before insert on orders
  for each row execute function guard_order_menu_open();


-- ---------------------------------------------------------------------
-- Quy tắc trang admin khi admin ghi thẳng vào bảng (supabase-js, role `authenticated`).
-- Chỉ áp cho role `authenticated`: các hàm của hệ thống (đặt đơn, hủy, hết hạn, publish...) chạy
-- bằng quyền chủ hàm, và Worker dùng service role, nên không bị chặn.
-- ---------------------------------------------------------------------

-- Món của menu: chỉ sửa khi menu từ hôm nay trở đi (giờ VN) và chưa chốt (nháp, hoặc đã publish
-- mà chưa tới giờ chốt; cron có thể chưa kịp đổi trạng thái sang 'closed').
create function guard_admin_menu_item_write() returns trigger
language plpgsql set search_path = public as $$
declare
  m daily_menus%rowtype;
  v_menu_id bigint := case when tg_op = 'DELETE' then old.menu_id else new.menu_id end;
begin
  if current_user = 'authenticated' then
    select * into m from daily_menus where id = v_menu_id;
    if found and (
         m.menu_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date
         or m.status = 'closed'
         or (m.status = 'published' and clock_timestamp() >= m.closes_at)
       ) then
      raise exception 'MENU_READ_ONLY';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger trg_admin_menu_item_write
  before insert or update or delete on daily_menu_items
  for each row execute function guard_admin_menu_item_write();

-- Menu: không tạo cho ngày đã qua; chỉ xoá menu nháp của hôm nay trở đi.
create function guard_admin_menu_write() returns trigger
language plpgsql set search_path = public as $$
declare
  v_menu_date date := case when tg_op = 'DELETE' then old.menu_date else new.menu_date end;
begin
  if current_user = 'authenticated' then
    if tg_op = 'DELETE' and old.status <> 'draft' then
      raise exception 'MENU_NOT_DRAFT';
    end if;
    if v_menu_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
      raise exception 'MENU_READ_ONLY';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create trigger trg_admin_menu_write
  before insert or delete on daily_menus
  for each row execute function guard_admin_menu_write();

revoke execute on function guard_admin_menu_item_write() from public, anon, authenticated;
revoke execute on function guard_admin_menu_write() from public, anon, authenticated;


-- Giới hạn của trang Cài đặt (cùng số với form, src/shared/admin-schemas.ts).
alter table settings
  add constraint settings_payment_window_range
    check (payment_window between interval '5 minutes' and interval '60 minutes'),
  add constraint settings_max_qty_range check (max_qty_per_order between 1 and 50),
  add constraint settings_max_orders_range check (max_orders_per_day between 1 and 20),
  add constraint settings_service_fee_range check (service_fee between 0 and 20000),
  add constraint settings_delivery_place_length check (char_length(delivery_place) <= 120),
  add constraint settings_bank_code_format check (bank_code ~ '^([0-9]{6})?$'),
  add constraint settings_bank_account_no_format check (bank_account_no ~ '^([0-9]{4,20})?$'),
  add constraint settings_bank_account_name_length check (char_length(bank_account_name) <= 50),
  -- Đã điền tài khoản nhận tiền thì phải đủ ngân hàng và số tài khoản (để trống cả ba thì được).
  add constraint settings_bank_complete check (
    (bank_code = '' and bank_account_no = '' and bank_account_name = '')
    or (bank_code <> '' and bank_account_no <> '')
  );
