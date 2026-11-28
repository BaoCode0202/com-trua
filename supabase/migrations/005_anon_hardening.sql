-- =====================================================================
-- 005_anon_hardening.sql — Siết quyền của khách CHƯA đăng nhập (anon)
--   • Khách chỉ thấy menu từ hôm nay trở đi (giờ Việt Nam). Menu ngày cũ, kèm số suất
--     đã đặt từng ngày, chỉ người đã đăng nhập mới xem được.
--   • Bảng tạo mới về sau KHÔNG tự cấp quyền cho anon. Bảng nào cần mở cho khách thì
--     phải grant rõ ràng trong migration của bảng đó (như 004 đã làm).
-- =====================================================================

-- Policy của daily_menu_items và dishes (004) đi qua daily_menus bằng EXISTS,
-- nên giới hạn ngày ở đây cũng áp dụng luôn cho món và tên món.
alter policy menus_select_anon on daily_menus
  using (status <> 'draft'
         and menu_date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date);

-- Supabase mặc định cấp mọi quyền trên bảng mới cho anon; 001 chỉ thu hồi trên các bảng
-- có tại thời điểm đó. Thu hồi luôn quyền mặc định để bảng mới không vô tình mở cho khách.
alter default privileges for role postgres in schema public
  revoke all on tables from anon;
