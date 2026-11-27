-- =====================================================================
-- 002_dish_tag.sql — Nhãn tuỳ chọn cho món (VD "Đặc sản Ninh Bình")
-- Hiển thị dạng chip trên thẻ món ở trang Mâm hôm nay.
-- =====================================================================
alter table dishes
  add column tag text check (tag is null or char_length(tag) between 1 and 40);
