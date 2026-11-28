-- =====================================================================
-- 012_admin_operations.sql — Trang admin vận hành /admin/orders (Phase 8)
--   Worker gọi bằng service role sau khi đã kiểm tra quyền admin (như 007). Quy tắc nằm ở đây,
--   không ở giao diện (CLAUDE.md quy tắc 2):
--   • mark_refund_done: dòng hoàn chỉ đi một chiều "chờ" → "đã hoàn", ghi giờ hoàn.
--   • refund_unmatched_transaction: tiền vào không khớp đơn nào → tạo yêu cầu hoàn (lý do
--     'manual') về tài khoản admin nhập (SePay không gửi số tài khoản người chuyển), rồi đưa
--     giao dịch ra khỏi danh sách "chưa khớp" (match_status = 'refund_requested').
--   • ignore_unmatched_transaction: giao dịch không cần gán, không cần hoàn → bỏ qua kèm lý do
--     (match_status = 'ignored', lý do ở cột mới bank_transactions.admin_note).
--   • mark_menu_delivered: "Cơm đã tới" chỉ cho mâm hôm nay, sau giờ chốt, mỗi menu một lần.
--   • admin_cancel_order: báo ORDER_NOT_FOUND khi id không có thật.
--   • Admin không ghi thẳng vào refunds nữa (trước đây RLS cho "for all"): mọi thay đổi đi qua
--     các hàm trên hoặc do database tự tạo (queue_refund).
--   • Realtime cho refunds và bank_transactions (trang admin tự cập nhật; RLS vẫn áp dụng).
--   Mã lỗi mới: REFUND_NOT_FOUND, REFUND_ALREADY_DONE, MENU_NOT_TODAY, MENU_NOT_CLOSED,
--   MENU_ALREADY_DELIVERED, NOTE_REQUIRED. Dùng lại: TX_NOT_ASSIGNABLE, ORDER_NOT_FOUND (001),
--   MENU_NOT_FOUND (007).
-- =====================================================================

create function mark_refund_done(p_refund_id bigint) returns refunds
language plpgsql security definer set search_path = public as $$
declare v_refund refunds%rowtype;
begin
  select * into v_refund from refunds where id = p_refund_id for update;
  if not found then raise exception 'REFUND_NOT_FOUND'; end if;
  if v_refund.status <> 'pending' then raise exception 'REFUND_ALREADY_DONE'; end if;

  update refunds set status = 'done', done_at = now()
   where id = p_refund_id
  returning * into v_refund;
  return v_refund;
end $$;


create function refund_unmatched_transaction(
  p_sepay_id bigint, p_bank_code text, p_account_no text, p_account_name text, p_note text
) returns refunds
language plpgsql security definer set search_path = public as $$
declare
  v_tx     bank_transactions%rowtype;
  v_refund refunds%rowtype;
begin
  select * into v_tx from bank_transactions where sepay_id = p_sepay_id for update;
  if not found or v_tx.match_status <> 'no_order' then raise exception 'TX_NOT_ASSIGNABLE'; end if;

  insert into refunds (order_id, bank_transaction_id, user_id, amount, reason, note,
                       to_bank_code, to_account_no, to_account_name)
  values (null, v_tx.sepay_id, null, v_tx.amount, 'manual', nullif(btrim(p_note), ''),
          p_bank_code, p_account_no, btrim(p_account_name))
  returning * into v_refund;

  update bank_transactions set match_status = 'refund_requested' where sepay_id = p_sepay_id;
  return v_refund;
end $$;


create function mark_menu_delivered(p_menu_id bigint) returns daily_menus
language plpgsql security definer set search_path = public as $$
declare m daily_menus%rowtype;
begin
  select * into m from daily_menus where id = p_menu_id for update;
  if not found then raise exception 'MENU_NOT_FOUND'; end if;
  -- Tin Discord "Cơm về tới văn phòng rồi!" không ghi ngày: chỉ báo cho mâm hôm nay.
  if m.menu_date <> (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'MENU_NOT_TODAY';
  end if;
  if m.status = 'draft' or now() < m.closes_at then raise exception 'MENU_NOT_CLOSED'; end if;
  if m.delivered_at is not null then raise exception 'MENU_ALREADY_DELIVERED'; end if;

  update daily_menus set delivered_at = now()
   where id = m.id
  returning * into m;
  return m;
end $$;

-- Giao dịch không cần gán cũng không cần hoàn (tiền giả lập lúc thử, lãi ngân hàng, chủ quán tự
-- nạp...): admin bỏ qua, bắt buộc ghi lý do. Giao dịch vẫn nằm trong bảng để đối soát.
alter table bank_transactions add column admin_note text
  check (admin_note is null or char_length(admin_note) between 1 and 200);

create function ignore_unmatched_transaction(p_sepay_id bigint, p_note text)
returns bank_transactions
language plpgsql security definer set search_path = public as $$
declare
  v_tx   bank_transactions%rowtype;
  v_note text := nullif(btrim(p_note), '');
begin
  if v_note is null then raise exception 'NOTE_REQUIRED'; end if;
  select * into v_tx from bank_transactions where sepay_id = p_sepay_id for update;
  if not found or v_tx.match_status <> 'no_order' then raise exception 'TX_NOT_ASSIGNABLE'; end if;

  update bank_transactions set match_status = 'ignored', admin_note = v_note
   where sepay_id = p_sepay_id
  returning * into v_tx;
  return v_tx;
end $$;

revoke execute on function mark_refund_done(bigint) from public, anon, authenticated;
revoke execute on function refund_unmatched_transaction(bigint, text, text, text, text)
  from public, anon, authenticated;
revoke execute on function mark_menu_delivered(bigint) from public, anon, authenticated;
revoke execute on function ignore_unmatched_transaction(bigint, text) from public, anon, authenticated;
grant  execute on function mark_refund_done(bigint) to service_role;
grant  execute on function refund_unmatched_transaction(bigint, text, text, text, text) to service_role;
grant  execute on function mark_menu_delivered(bigint) to service_role;
grant  execute on function ignore_unmatched_transaction(bigint, text) to service_role;


-- Tài khoản nhận của yêu cầu hoàn tay cũng phải hợp lệ như tài khoản trong hồ sơ (011). Chỉ áp cho
-- dòng 'manual' mới: dòng cũ do database tự tạo có thể chưa có tài khoản (điền sau).
-- coalesce: so khớp regex với NULL ra NULL, mà CHECK coi NULL là đạt.
alter table refunds
  add constraint refunds_manual_account_valid check (
    reason <> 'manual'
    or coalesce(to_bank_code ~ '^[0-9]{6}$'
                 and to_account_no ~ '^[0-9]{4,20}$'
                 and char_length(btrim(to_account_name)) between 1 and 50,
                 false)
  );


-- Admin hủy đơn: id không có thật thì báo ORDER_NOT_FOUND (do_cancel không kiểm tra, trả về
-- một dòng toàn NULL). Lý do để trống lưu NULL thay vì chuỗi rỗng.
create or replace function admin_cancel_order(p_order_id uuid, p_note text) returns orders
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from orders where id = p_order_id;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  return do_cancel(p_order_id, 'admin', nullif(btrim(p_note), ''));
end $$;

revoke execute on function admin_cancel_order(uuid, text) from public, anon, authenticated;
grant  execute on function admin_cancel_order(uuid, text) to service_role;


-- Admin chỉ đọc refunds và bank_transactions; ghi qua các hàm trên (service role), webhook, hoặc
-- do database tự tạo. Policy "for all" của admin trên refunds không còn dùng để ghi: refunds_select
-- đã cho admin đọc mọi dòng.
revoke insert, update, delete, truncate on refunds from authenticated;
revoke insert, update, delete, truncate on bank_transactions from authenticated;
drop policy refunds_admin on refunds;


alter publication supabase_realtime add table refunds, bank_transactions;
