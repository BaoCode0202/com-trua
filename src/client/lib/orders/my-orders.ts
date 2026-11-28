import { addDays, formatVnShortDate, vnDateOf } from '@shared/time';
import type { OrderStatus } from '@shared/order-api';

// Logic thuần của trang "Đơn của tôi" (PLAN mục 15.5, mockup DonCuaToi), tách khỏi React để test.

export type RefundStatus = 'pending' | 'done';

export interface MyOrderRefund {
  amount: number;
  status: RefundStatus;
  /** ISO; có khi đã hoàn xong. */
  doneAt: string | null;
}

export interface MyOrderLine {
  /** Id món trong menu (để "Đặt lại mâm này"). */
  menuItemId: number;
  dishName: string;
  qty: number;
  unitPrice: number;
}

export interface MyOrder {
  id: string;
  code: string;
  status: OrderStatus;
  total: number;
  serviceFee: number;
  paidAmount: number;
  note: string | null;
  /** ISO. */
  paymentExpiresAt: string;
  /** ISO. */
  createdAt: string;
  menuId: number;
  /** "YYYY-MM-DD". */
  menuDate: string;
  /** ISO: giờ chốt, hủy được tới trước giờ này. */
  menuClosesAt: string;
  /** ISO: admin bấm "Cơm đã tới"; null nếu chưa. */
  deliveredAt: string | null;
  lines: MyOrderLine[];
  refunds: MyOrderRefund[];
}

/** Trạng thái để hiện (chip màu). */
export type MyOrderDisplayStatus = 'pending' | 'paid' | 'delivered' | 'cancelled' | 'expired';

export const STATUS_LABELS: Readonly<Record<MyOrderDisplayStatus, string>> = {
  pending: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  delivered: 'Đã nhận cơm',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn',
};

/** Bây giờ vẫn còn trước mốc `iso`. */
const isNowBefore = (iso: string, now: Date) => now.getTime() < Date.parse(iso);

/** Đơn chờ mà đã quá hạn thì hiện "Hết hạn" luôn (cron có thể chưa kịp đổi trạng thái). */
export function displayStatus(order: MyOrder, now: Date): MyOrderDisplayStatus {
  switch (order.status) {
    case 'pending_payment':
      return isNowBefore(order.paymentExpiresAt, now) ? 'pending' : 'expired';
    case 'paid':
      return order.deliveredAt ? 'delivered' : 'paid';
    case 'cancelled':
      return 'cancelled';
    case 'expired':
      return 'expired';
  }
}

export interface RefundChip {
  kind: RefundStatus;
  amount: number;
  /** "27/11" cho chip "Đã hoàn"; null khi đang chờ. */
  doneOn: string | null;
}

/** Chip hoàn tiền: còn dòng nào chờ thì "Đang chờ hoàn X", hết thì "Đã hoàn X · dd/mm". */
export function refundChip(refunds: readonly MyOrderRefund[]): RefundChip | null {
  if (refunds.length === 0) return null;
  const pending = refunds.filter((refund) => refund.status === 'pending');
  if (pending.length > 0) {
    return { kind: 'pending', amount: sum(pending), doneOn: null };
  }
  const lastDone = refunds
    .map((refund) => refund.doneAt)
    .filter((doneAt): doneAt is string => doneAt !== null)
    .sort()
    .at(-1);
  return {
    kind: 'done',
    amount: sum(refunds),
    doneOn: lastDone ? formatVnShortDate(vnDateOf(new Date(lastDone))) : null,
  };
}

function sum(refunds: readonly MyOrderRefund[]): number {
  return refunds.reduce((total, refund) => total + refund.amount, 0);
}

export function refundChipLabel(chip: RefundChip, formatMoney: (amount: number) => string): string {
  if (chip.kind === 'pending') return `Đang chờ hoàn ${formatMoney(chip.amount)}`;
  return chip.doneOn
    ? `Đã hoàn ${formatMoney(chip.amount)} · ${chip.doneOn}`
    : `Đã hoàn ${formatMoney(chip.amount)}`;
}

/** Tự hủy được: đơn chờ (còn hạn) hoặc đã trả, trước giờ chốt (như hàm cancel_order). */
export function canCancel(order: MyOrder, now: Date): boolean {
  const status = displayStatus(order, now);
  return (status === 'pending' || status === 'paid') && isNowBefore(order.menuClosesAt, now);
}

/** "Thanh toán tiếp": đơn chờ còn hạn. */
export function canContinuePayment(order: MyOrder, now: Date): boolean {
  return displayStatus(order, now) === 'pending';
}

/** "Đặt lại mâm này": đơn hết hạn hoặc đã hủy mà mâm của ngày đó vẫn còn mở. */
export function canReorder(order: MyOrder, now: Date): boolean {
  const status = displayStatus(order, now);
  return (status === 'expired' || status === 'cancelled') && isNowBefore(order.menuClosesAt, now);
}

/**
 * Số tiền được hoàn khi tự hủy, đúng như database tính (refundable_on_cancel, migration 006):
 * phần đã trả cho đơn này, trừ phí dịch vụ (người đặt tự hủy thì không hoàn phí).
 */
export function refundOnCancel(
  order: Pick<MyOrder, 'paidAmount' | 'total' | 'serviceFee'>,
): number {
  return Math.max(Math.min(order.paidAmount, order.total) - order.serviceFee, 0);
}

/**
 * Hộp thoại nào khi bấm "Hủy đơn" (PLAN mục 15.5):
 * - `unpaid`: không có gì phải hoàn → hỏi "Hủy đơn CMxxxx?".
 * - `needs-account`: có tiền phải hoàn mà chưa lưu tài khoản → form tài khoản rồi mới hủy.
 * - `has-account`: có tiền phải hoàn, đã có tài khoản → hỏi lại, nói rõ tiền về đâu.
 */
export type CancelFlow = 'unpaid' | 'needs-account' | 'has-account';

export function cancelFlow(order: MyOrder, hasRefundAccount: boolean): CancelFlow {
  if (refundOnCancel(order) === 0) return 'unpaid';
  return hasRefundAccount ? 'has-account' : 'needs-account';
}

export type MyOrdersFilter = 'all' | 'active' | 'refund';

export const FILTER_LABELS: Readonly<Record<MyOrdersFilter, string>> = {
  all: 'Tất cả',
  active: 'Đang xử lý',
  refund: 'Hủy & hoàn tiền',
};

/** "Đang xử lý": chờ thanh toán hoặc đã trả mà cơm chưa tới. "Hủy & hoàn tiền": hủy, hết hạn, có hoàn. */
export function matchesFilter(order: MyOrder, filter: MyOrdersFilter, now: Date): boolean {
  const status = displayStatus(order, now);
  if (filter === 'active') return status === 'pending' || status === 'paid';
  if (filter === 'refund') {
    return status === 'cancelled' || status === 'expired' || order.refunds.length > 0;
  }
  return true;
}

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

/** "Hôm nay · Thứ Hai 30/11", "Hôm qua · Chủ nhật 29/11", "Thứ Sáu · 27/11". */
export function dayLabel(menuDate: string, now: Date): string {
  const [year, month, day] = menuDate.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const shortDate = formatVnShortDate(menuDate);
  const today = vnDateOf(now);
  if (menuDate === today) return `Hôm nay · ${weekday} ${shortDate}`;
  if (menuDate === addDays(today, -1)) {
    return `Hôm qua · ${weekday} ${shortDate}`;
  }
  return `${weekday} · ${shortDate}`;
}

export interface MyOrdersDay {
  menuDate: string;
  label: string;
  orders: MyOrder[];
}

/** Nhóm theo ngày của mâm, ngày mới nhất trước; trong một ngày, đơn đặt sau đứng trước. */
export function groupByDay(orders: readonly MyOrder[], now: Date): MyOrdersDay[] {
  const byDate = new Map<string, MyOrder[]>();
  for (const order of orders) {
    byDate.set(order.menuDate, [...(byDate.get(order.menuDate) ?? []), order]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([menuDate, dayOrders]) => ({
      menuDate,
      label: dayLabel(menuDate, now),
      orders: [...dayOrders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }));
}

/** Tổng tiền các đơn đã thanh toán có mâm trong tháng hiện tại (giờ VN); không tính đơn hủy. */
export function monthTotal(
  orders: readonly MyOrder[],
  now: Date,
): { month: number; total: number } {
  const monthPrefix = vnDateOf(now).slice(0, 7);
  const total = orders
    .filter((order) => order.status === 'paid' && order.menuDate.startsWith(monthPrefix))
    .reduce((sum, order) => sum + order.total, 0);
  return { month: Number(monthPrefix.slice(5, 7)), total };
}

/**
 * Tổng tiền đang chờ hoàn của mọi đơn. Lớn hơn 0 mà chưa lưu tài khoản thì phải nhắc: dòng hoàn
 * tạo khi chưa có tài khoản (chuyển thừa, tiền về muộn...) chỉ có chỗ nhận khi người dùng lưu.
 */
export function pendingRefundTotal(orders: readonly MyOrder[]): number {
  return orders
    .flatMap((order) => order.refunds)
    .filter((refund) => refund.status === 'pending')
    .reduce((total, refund) => total + refund.amount, 0);
}
