-- =====================================================================
-- 010_payment_deadline.sql — Hạn thanh toán là hạn thật (review Phase 6)
--   Trước: đơn quá hạn chỉ bị chuyển "expired" khi cron chạy (mỗi 5 phút). Trong khoảng đó:
--   • tiền chuyển SAU hạn vẫn được tính là đã trả, trong khi trang thanh toán đã báo "HẾT HẠN"
--     (người dùng có thể đặt lại và trả hai lần);
--   • "Đặt lại mâm này" bị chặn vì đơn cũ vẫn "chờ thanh toán" (mỗi người một đơn chờ).
--   Nay:
--   • apply_payment so giờ NGÂN HÀNG ghi nhận giao dịch (bank_transactions.transaction_date,
--     không có thì giờ hiện tại) với hạn của đơn: chuyển kịp hạn mà webhook tới trễ (SePay gửi
--     lại sau sự cố) vẫn nhận; chuyển sau hạn thì cho đơn hết hạn rồi hoàn như tiền về muộn.
--   • Trước khi tạo đơn mới, đơn quá hạn của chính người đó được cho hết hạn ngay (trigger).
--   • expire_order(): một chỗ duy nhất cho việc hết hạn một đơn (trả suất, hoàn phần đã chuyển
--     thiếu trừ phí), dùng chung cho cron, apply_payment và trigger.
-- =====================================================================

create function expire_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found or v_order.status <> 'pending_payment' then return; end if;
  perform release_quota(v_order.id);
  perform queue_refund(v_order.id, v_order.user_id,
                       refundable_on_cancel(v_order, true), 'underpaid_expired');
  update orders set status = 'expired', cancelled_by = 'system' where id = v_order.id;
end $$;

revoke execute on function expire_order(uuid) from public, anon, authenticated;
grant  execute on function expire_order(uuid) to service_role;


-- Cron: như 006 nhưng dùng expire_order.
create or replace function expire_overdue_orders() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_id    uuid;
  v_count int := 0;
begin
  for v_id in
    select id from orders
     where status = 'pending_payment' and payment_expires_at <= now()
       for update skip locked
  loop
    perform expire_order(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke execute on function expire_overdue_orders() from public, anon, authenticated;
grant  execute on function expire_overdue_orders() to service_role;


create or replace function apply_payment(p_order_id uuid, p_amount int, p_tx bigint) returns text
language plpgsql set search_path = public as $$
declare
  v_order    orders%rowtype;
  v_paid_at  timestamptz;
begin
  select * into v_order from orders where id = p_order_id for update;

  -- Tiền chuyển sau hạn (theo giờ ngân hàng) vào một đơn còn "chờ": đơn đã hết hạn từ trước khi
  -- có tiền, chỉ là cron chưa kịp chạy. Cho hết hạn ngay rồi xử lý như tiền về muộn bên dưới.
  if v_order.status = 'pending_payment' then
    select transaction_date into v_paid_at from bank_transactions where sepay_id = p_tx;
    if coalesce(v_paid_at, now()) > v_order.payment_expires_at then
      perform expire_order(v_order.id);
      select * into v_order from orders where id = p_order_id;
    end if;
  end if;

  if v_order.status in ('expired', 'cancelled') then
    perform queue_refund(v_order.id, v_order.user_id, p_amount, 'late_payment', p_tx);
    return 'late_payment';
  elsif v_order.status = 'paid' then
    perform queue_refund(v_order.id, v_order.user_id, p_amount, 'duplicate_payment', p_tx);
    return 'duplicate_payment';
  end if;

  update orders set paid_amount = paid_amount + p_amount
   where id = v_order.id returning * into v_order;

  if v_order.paid_amount < v_order.total then
    return 'underpaid';
  end if;

  update orders set status = 'paid', paid_at = now() where id = v_order.id;
  perform queue_refund(v_order.id, v_order.user_id,
                       v_order.paid_amount - v_order.total, 'overpaid', p_tx);
  return 'matched';
end $$;

revoke execute on function apply_payment(uuid, int, bigint) from public, anon, authenticated;
grant  execute on function apply_payment(uuid, int, bigint) to service_role;


-- Đặt đơn mới: đơn quá hạn của chính người đó hết hạn trước, để không vướng "mỗi người một đơn
-- chờ thanh toán" (VD bấm "Đặt lại mâm này" ngay khi trang báo hết hạn).
create function expire_own_overdue_orders() returns trigger
language plpgsql set search_path = public as $$
declare v_id uuid;
begin
  for v_id in
    select id from orders
     where user_id = new.user_id and status = 'pending_payment' and payment_expires_at <= now()
       for update skip locked
  loop
    perform expire_order(v_id);
  end loop;
  return new;
end $$;

revoke execute on function expire_own_overdue_orders() from public, anon, authenticated;

create trigger trg_order_expire_own_overdue
  before insert on orders
  for each row execute function expire_own_overdue_orders();
