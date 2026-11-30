import { formatVnd } from '@shared/money';
import { formatVnClock } from '@shared/time';
import type { OrderView } from '@client/lib/orders/orders-repository';
import type { PaymentPhase } from '@client/lib/payments/payment-view';

// Câu chữ và luật hiển thị (thuần) của trang thanh toán và trang thành công (PLAN mục 15.3, 15.4).

/** Hạn thanh toán mặc định (PLAN mục 2.2): độ dài đầy của thanh thời gian. */
export const DEFAULT_PAYMENT_WINDOW_MS = 15 * 60 * 1000;

type OrderTotals = Pick<OrderView, 'code' | 'total' | 'lines'>;

export function portionTotal(lines: readonly Pick<OrderView['lines'][number], 'qty'>[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

/** "Đơn CMA7K2Q9 · 3 suất · 124.000đ" dưới tiêu đề "Quét mã để chốt mâm". */
export function orderHeadline(order: OrderTotals): string {
  return `Đơn ${order.code} · ${portionTotal(order.lines)} suất · ${formatVnd(order.total)}`;
}

/** "Thịt rang cháy cạnh x1, Gà rang gừng x2 (đổi từ Cá kho riềng)". */
export function linesSummary(
  lines: readonly Pick<OrderView['lines'][number], 'dishName' | 'qty' | 'swappedFrom'>[],
): string {
  return lines
    .map((line) => {
      const swapped = line.swappedFrom ? ` (đổi từ ${line.swappedFrom})` : '';
      return `${line.dishName} x${line.qty}${swapped}`;
    })
    .join(', ');
}

/** Thẻ vàng và toast khi chuyển thiếu: "Mới nhận 100.000đ, còn thiếu 24.000đ". */
export function underpaidTitle(paidAmount: number, due: number): string {
  return `Mới nhận ${formatVnd(paidAmount)}, còn thiếu ${formatVnd(due)}`;
}

/** Dòng dưới thanh thời gian: hạn của mã, và giờ chốt mâm nếu khác. */
export function deadlineCaption(paymentExpiresAt: string, menuClosesAt: string): string {
  const expires = formatVnClock(paymentExpiresAt);
  const closes = formatVnClock(menuClosesAt);
  if (expires === closes) return `Mã dùng được tới giờ chốt ${closes}.`;
  return `Mã dùng được tới ${expires}, muộn nhất là giờ chốt ${closes}.`;
}

export interface DeadlineProgress {
  /** Phần còn lại của thanh, 0–100. */
  percent: number;
  secondsLeft: number;
  secondsTotal: number;
}

/** Thanh thời gian còn lại của mã QR: đầy khi vừa đặt, hết khi tới hạn. */
export function deadlineProgress(
  paymentExpiresAt: string,
  now: Date,
  windowMs: number = DEFAULT_PAYMENT_WINDOW_MS,
): DeadlineProgress {
  const leftMs = Math.max(0, Date.parse(paymentExpiresAt) - now.getTime());
  const clampedMs = Math.min(leftMs, windowMs);
  return {
    percent: windowMs > 0 ? Math.round((clampedMs / windowMs) * 100) : 0,
    secondsLeft: Math.ceil(clampedMs / 1000),
    secondsTotal: Math.round(windowMs / 1000),
  };
}

function isBeforeCutoff(order: Pick<OrderView, 'menuClosesAt'>, now: Date): boolean {
  return Date.parse(order.menuClosesAt) > now.getTime();
}

/** "Hủy đơn": chỉ khi chưa nhận đồng nào và mâm còn mở (hủy có hoàn tiền làm ở Phase 7). */
export function canCancelOrder(
  order: Pick<OrderView, 'paidAmount' | 'menuClosesAt'>,
  phase: PaymentPhase,
  now: Date,
): boolean {
  return phase === 'waiting' && order.paidAmount === 0 && isBeforeCutoff(order, now);
}

/** "Đặt lại mâm này": đơn hết hạn mà mâm vẫn còn mở. */
export function canReorder(
  order: Pick<OrderView, 'menuClosesAt'>,
  phase: PaymentPhase,
  now: Date,
): boolean {
  return phase === 'expired' && isBeforeCutoff(order, now);
}

export type JourneyState = 'done' | 'next' | 'later';

export interface JourneyStep {
  label: string;
  detail: string;
  state: JourneyState;
}

/** Hành trình 4 bước trên trang thành công (ThanhCong). Đơn ở đây đã trả đủ tiền. */
export function journeySteps(
  order: Pick<OrderView, 'menuClosesAt'>,
  deliveryTime: string | null,
  now: Date,
): JourneyStep[] {
  const isClosed = !isBeforeCutoff(order, now);
  const closes = formatVnClock(order.menuClosesAt);
  return [
    { label: 'Đặt món', detail: 'xong', state: 'done' },
    { label: 'Thanh toán', detail: 'xong', state: 'done' },
    {
      label: 'Chốt mâm',
      detail: isClosed ? `${closes} · xong` : `${closes} · sắp tới`,
      state: isClosed ? 'done' : 'next',
    },
    {
      label: 'Cơm tới văn phòng',
      detail: deliveryTime ?? 'báo trên #com-trua',
      state: isClosed ? 'next' : 'later',
    },
  ];
}

/** Câu dưới "Mâm cơm đã được chốt": giờ cơm tới (nếu có) và nơi báo khi cơm tới. */
export function successIntro(deliveryTime: string | null): string {
  return deliveryTime
    ? `Cơm về tận văn phòng lúc ${deliveryTime}, tới nơi sẽ báo trên kênh #com-trua.`
    : 'Cơm tới văn phòng sẽ báo trên kênh #com-trua nhé.';
}
