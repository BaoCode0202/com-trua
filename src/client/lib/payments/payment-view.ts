import type { OrderStatus } from '@shared/order-api';

// Trạng thái trang thanh toán (PLAN mục 11.3, 15.3), tính từ đơn và giờ hiện tại.

/**
 * - `waiting`: chưa nhận đồng nào, còn hạn.
 * - `underpaid`: đã nhận một phần, còn hạn; QR đổi sang số còn thiếu.
 * - `expired`: quá hạn mà chưa đủ (kể cả khi cron chưa kịp đổi trạng thái đơn).
 * - `paid`: đủ tiền → chuyển sang trang thành công.
 * - `cancelled`: đơn đã hủy.
 */
export type PaymentPhase = 'waiting' | 'underpaid' | 'expired' | 'paid' | 'cancelled';

export interface PaymentOrderState {
  status: OrderStatus;
  total: number;
  paidAmount: number;
  /** ISO. */
  paymentExpiresAt: string;
}

export function paymentPhase(order: PaymentOrderState, now: Date): PaymentPhase {
  if (order.status === 'paid') return 'paid';
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'expired') return 'expired';
  if (Date.parse(order.paymentExpiresAt) <= now.getTime()) return 'expired';
  return order.paidAmount > 0 ? 'underpaid' : 'waiting';
}

/** Số tiền còn phải chuyển (hiện trên QR và dòng "Số tiền"). */
export function amountDue(order: Pick<PaymentOrderState, 'total' | 'paidAmount'>): number {
  return Math.max(0, order.total - order.paidAmount);
}

/** Còn chờ tiền về thì theo dõi đơn (Realtime + hỏi lại định kỳ); xong hoặc hết hạn thì thôi. */
export function isAwaitingPayment(phase: PaymentPhase): boolean {
  return phase === 'waiting' || phase === 'underpaid';
}

/**
 * Theo dõi đơn thêm chừng này sau hạn: tiền chuyển kịp hạn (theo giờ ngân hàng) vẫn được nhận dù
 * webhook tới trễ (migration 010), nên trang đã báo "Hết hạn" vẫn phải kịp chuyển sang "Thành công".
 */
export const WATCH_GRACE_MS = 10 * 60 * 1000;

/**
 * Có cần nghe Realtime và hỏi lại database không: đơn còn "chờ thanh toán" trong database và chưa
 * quá hạn quá WATCH_GRACE_MS. Không dựa vào đồng hồ máy người dùng để thôi theo dõi đúng lúc hạn.
 */
export function shouldWatchOrder(
  order: Pick<PaymentOrderState, 'status' | 'paymentExpiresAt'>,
  now: Date,
): boolean {
  if (order.status !== 'pending_payment') return false;
  return now.getTime() < Date.parse(order.paymentExpiresAt) + WATCH_GRACE_MS;
}
