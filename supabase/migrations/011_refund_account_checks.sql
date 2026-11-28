-- =====================================================================
-- 011_refund_account_checks.sql — Tài khoản nhận hoàn (Phase 7)
--   Người dùng tự sửa 3 cột này qua supabase-js (RLS profiles_update_self + quyền theo cột từ 001),
--   nên quy tắc nằm ở database, không chỉ ở form (CLAUDE.md quy tắc 2). Dòng hoàn tiền chụp lại
--   tài khoản từ hồ sơ lúc tạo (queue_refund); admin dùng để chuyển hoàn bằng QR (Phase 8).
--   • Ngân hàng: mã BIN 6 số (như Cài đặt, dùng được ngay cho ảnh VietQR).
--   • Số tài khoản: 4–20 chữ số. Tên chủ tài khoản: 1–50 ký tự, không chỉ toàn khoảng trắng.
--   • Điền thì phải đủ cả ba, hoặc để trống cả ba.
--   • Dòng hoàn tiền tạo khi CHƯA có tài khoản (chuyển thừa, tiền về muộn, chuyển trùng, chuyển
--     thiếu rồi hết hạn) không có chỗ nhận: lưu tài khoản xong thì điền vào các dòng còn chờ đó.
--   • cancel_order khoá dòng đơn ngay lúc đọc: tiền về đúng lúc đang hủy không lọt qua bước
--     "cần tài khoản" (trước đây có thể tạo dòng hoàn không có tài khoản nhận).
-- =====================================================================

alter table profiles
  add constraint profiles_refund_bank_code_format
    check (refund_bank_code is null or refund_bank_code ~ '^[0-9]{6}$'),
  add constraint profiles_refund_account_no_format
    check (refund_account_no is null or refund_account_no ~ '^[0-9]{4,20}$'),
  add constraint profiles_refund_account_name_length
    check (refund_account_name is null or char_length(btrim(refund_account_name)) between 1 and 50),
  add constraint profiles_refund_account_complete check (
    (refund_bank_code is null and refund_account_no is null and refund_account_name is null)
    or (refund_bank_code is not null and refund_account_no is not null
        and refund_account_name is not null)
  );


-- Lưu tài khoản nhận hoàn → điền vào các dòng hoàn còn chờ mà chưa có tài khoản nhận. Chỉ dòng của
-- chính người đó, chỉ dòng còn trống (dòng đã có tài khoản thì giữ nguyên: admin có thể đang chuyển).
-- security definer: người dùng không có quyền sửa bảng refunds (chỉ admin).
create function fill_pending_refund_accounts() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.refund_account_no is not null then
    update refunds
       set to_bank_code    = new.refund_bank_code,
           to_account_no   = new.refund_account_no,
           to_account_name = new.refund_account_name
     where user_id = new.id and status = 'pending' and to_account_no is null;
  end if;
  return new;
end $$;

revoke execute on function fill_pending_refund_accounts() from public, anon, authenticated;

create trigger trg_profile_fill_pending_refunds
  after update of refund_bank_code, refund_account_no, refund_account_name on profiles
  for each row execute function fill_pending_refund_accounts();


-- Như 006, thêm `for update of o`: giữ dòng đơn từ lúc kiểm tra tới lúc hủy xong.
create or replace function cancel_order(p_user_id uuid, p_order_id uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select o.* into v_order
    from orders o join daily_menus m on m.id = o.menu_id
   where o.id = p_order_id and o.user_id = p_user_id and now() < m.closes_at
     for update of o;
  if not found then raise exception 'NOT_CANCELLABLE'; end if;

  if refundable_on_cancel(v_order, true) > 0
     and (select refund_account_no from profiles where id = p_user_id) is null then
    raise exception 'NEED_REFUND_ACCOUNT';
  end if;

  return do_cancel(p_order_id, 'user', null);
end $$;

revoke execute on function cancel_order(uuid, uuid) from public, anon, authenticated;
grant  execute on function cancel_order(uuid, uuid) to service_role;
