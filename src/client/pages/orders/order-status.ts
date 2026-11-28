import type { OrderStatus } from '@shared/order-api';

// Chip trạng thái đơn trên trang thanh toán (PLAN mục 15.3, 15.5).

export type OrderStatusTone = 'waiting' | 'done' | 'expired' | 'cancelled';

export interface OrderStatusView {
  label: string;
  tone: OrderStatusTone;
}

const VIEWS: Readonly<Record<OrderStatus, OrderStatusView>> = {
  pending_payment: { label: 'Đang chờ thanh toán', tone: 'waiting' },
  paid: { label: 'Đã thanh toán', tone: 'done' },
  expired: { label: 'Hết hạn thanh toán', tone: 'expired' },
  cancelled: { label: 'Đã hủy', tone: 'cancelled' },
};

export function orderStatusView(status: OrderStatus): OrderStatusView {
  return VIEWS[status];
}

/** Đơn còn đang chờ tiền và chưa quá hạn: mới cần đồng hồ đếm ngược. */
export function isAwaitingPayment(
  status: OrderStatus,
  paymentExpiresAt: string,
  now: Date,
): boolean {
  return status === 'pending_payment' && Date.parse(paymentExpiresAt) > now.getTime();
}
