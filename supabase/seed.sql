-- =====================================================================
-- seed.sql — dữ liệu mẫu cho DB LOCAL (PLAN mục 8.3).
-- Tự chạy sau migrations khi `supabase db reset`. KHÔNG nạp lên project thật:
-- `supabase db push` bỏ qua file này.
-- Tên món và giá lấy đúng từ mockup docs/design/NinhBinh.dc.html.
-- =====================================================================

-- Cài đặt: tài khoản nhận tiền GIẢ, chỉ để dựng giao diện ở local.
update settings
   set delivery_place    = 'Văn phòng',
       delivery_time     = '12:00',
       bank_code         = '970422',               -- mã BIN mẫu để ảnh VietQR hiển thị được
       bank_account_no   = '0000000000',           -- số tài khoản giả
       bank_account_name = 'TAI KHOAN THU NGHIEM'; -- tên giả

-- Thư viện món (10 món trong mockup)
insert into dishes (name, default_price, tag) values
  ('Thịt rang cháy cạnh',  40000, null),
  ('Cá kho riềng',         45000, null),
  ('Gà rang gừng',         42000, null),
  ('Đậu phụ sốt cà chua',  32000, null),
  ('Nem rán',              40000, null),
  ('Sườn xào chua ngọt',   45000, null),
  ('Trứng đúc thịt',       35000, null),
  ('Cơm cháy sốt tim cật', 50000, 'Đặc sản Ninh Bình'),
  ('Cơm rang dưa bò',      45000, null),
  ('Dê núi xào sả ớt',     60000, null);

-- Một menu nháp cho ngày mai (giờ Việt Nam). closes_at do trigger tự tính.
-- Giữ các trạng thái như mockup: "Cá kho riềng" còn 3 suất, "Dê núi xào sả ớt" đang tắt.
with menu as (
  insert into daily_menus (menu_date)
  values ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1)
  returning id
)
insert into daily_menu_items (menu_id, dish_id, price, quota, is_available, sort)
select menu.id,
       d.id,
       d.default_price,
       case d.name when 'Cá kho riềng' then 3 end,
       d.name <> 'Dê núi xào sả ớt',
       d.id::int
  from menu cross join dishes d;
