-- =====================================================================
-- 006_keep_service_fee.sql — Phí dịch vụ không được hoàn khi người đặt bỏ đơn
--   Quy tắc (Baro chốt 28/11/2026, PLAN mục 2.2):
--   • Người đặt tự hủy, hoặc chuyển thiếu rồi đơn hết hạn: hoàn số đã trả TRỪ phí dịch vụ
--     (đã trả không quá phí thì không hoàn gì).
--   • Admin hủy (VD quán báo hết món): hoàn cả phí.
--   • Tiền về muộn, chuyển trùng, chuyển thừa: hoàn đủ số đó như cũ (apply_payment không đổi).
--   Sửa kèm: đơn chuyển THỪA rồi bị hủy trước đây hoàn phần thừa hai lần (một lần lúc nhận
--   tiền với lý do 'overpaid', một lần nữa lúc hủy). Giờ lúc hủy chỉ tính phần trả cho đơn.
-- =====================================================================

-- Số tiền phải hoàn khi một đơn bị hủy hoặc hết hạn.
--   least(paid_amount, total): phần đã trả cho chính đơn này; phần chuyển thừa đã được xếp hoàn riêng.
--   p_keep_fee: true = giữ lại phí dịch vụ (người đặt bỏ đơn), false = hoàn cả phí (admin hủy).
create function refundable_on_cancel(p_order orders, p_keep_fee boolean) returns int
language sql immutable set search_path = public as $$
  select greatest(
    least(p_order.paid_amount, p_order.total)
      - case when p_keep_fee then p_order.service_fee else 0 end,
    0);
$$;

revoke execute on function refundable_on_cancel(orders, boolean) from public, anon, authenticated;
grant  execute on function refundable_on_cancel(orders, boolean) to service_role;


create or replace function do_cancel(p_order_id uuid, p_by text, p_note text) returns orders
language plpgsql set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if v_order.status not in ('pending_payment', 'paid') then
    raise exception 'NOT_CANCELLABLE';
  end if;

  perform queue_refund(v_order.id, v_order.user_id,
                       refundable_on_cancel(v_order, p_by <> 'admin'),
                       case when p_by = 'admin' then 'admin_cancel' else 'user_cancel' end::refund_reason);
  perform release_quota(v_order.id);

  update orders
     set status = 'cancelled', cancelled_at = now(), cancelled_by = p_by, cancel_note = p_note
   where id = v_order.id
  returning * into v_order;
  return v_order;
end $$;

-- Người dùng hủy: chỉ đơn của mình, trước giờ chốt.
-- Chỉ đòi thông tin nhận hoàn khi thật sự còn tiền phải hoàn (sau khi trừ phí).
create or replace function cancel_order(p_user_id uuid, p_order_id uuid) returns orders
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select o.* into v_order
    from orders o join daily_menus m on m.id = o.menu_id
   where o.id = p_order_id and o.user_id = p_user_id and now() < m.closes_at;
  if not found then raise exception 'NOT_CANCELLABLE'; end if;

  if refundable_on_cancel(v_order, true) > 0
     and (select refund_account_no from profiles where id = p_user_id) is null then
    raise exception 'NEED_REFUND_ACCOUNT';
  end if;

  return do_cancel(p_order_id, 'user', null);
end $$;

-- Đơn quá hạn thanh toán → expired, trả suất, hoàn phần đã chuyển thiếu trừ phí (nếu còn)
create or replace function expire_overdue_orders() returns int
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
    perform queue_refund(v_order.id, v_order.user_id,
                         refundable_on_cancel(v_order, true), 'underpaid_expired');
    update orders set status = 'expired', cancelled_by = 'system' where id = v_order.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
