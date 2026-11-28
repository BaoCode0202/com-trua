import type { Enums } from './db.types';
import type { OrderStatus } from './order-api';
import { formatVnDayLabel } from './time';

// Bảng gửi quán (PLAN mục 15.7, 12): dùng chung cho tab "Gửi quán" ở trang admin và tin
// #com-admin lúc cron chốt mâm, để hai nơi luôn ra cùng một con số.

export interface SummaryLine {
  menuItemId: number;
  dishName: string;
  qty: number;
  unitPrice: number;
}

export interface SummaryOrder {
  status: OrderStatus;
  /** Có tiền từ giao dịch giả lập (sepay_id < 0) trong các khoản đã về của đơn. */
  isSimulated: boolean;
  lines: readonly SummaryLine[];
}

export interface DishSummary {
  menuItemId: number;
  dishName: string;
  qty: number;
  /** Tiền của món đó (đồng). */
  total: number;
}

/**
 * Đơn đã trả bằng tiền thật: tính vào tin gửi quán và số liệu. Đơn có tiền giả lập (thử trên
 * prod) không tính, để quán không nấu suất chưa ai trả.
 */
export function isRealPaid(order: SummaryOrder): boolean {
  return order.status === 'paid' && !order.isSimulated;
}

/** Số đơn "đã trả" bằng tiền giả lập, để nói rõ là không tính. */
export function simulatedPaidCount(orders: readonly SummaryOrder[]): number {
  return orders.filter((order) => order.status === 'paid' && order.isSimulated).length;
}

/**
 * Tổng suất và tiền theo món của các đơn đã trả bằng tiền thật, nhiều suất nhất trước. Cùng điều
 * kiện với view `menu_item_summary`, trừ đơn giả lập.
 */
export function dishSummary(orders: readonly SummaryOrder[]): DishSummary[] {
  const byItem = new Map<number, DishSummary>();
  for (const order of orders) {
    if (!isRealPaid(order)) continue;
    for (const line of order.lines) {
      const current = byItem.get(line.menuItemId);
      byItem.set(line.menuItemId, {
        menuItemId: line.menuItemId,
        dishName: line.dishName,
        qty: (current?.qty ?? 0) + line.qty,
        total: (current?.total ?? 0) + line.qty * line.unitPrice,
      });
    }
  }
  return [...byItem.values()].sort(
    (a, b) => b.qty - a.qty || a.dishName.localeCompare(b.dishName, 'vi'),
  );
}

export function totalPortions(summary: readonly DishSummary[]): number {
  return summary.reduce((sum, dish) => sum + dish.qty, 0);
}

/** Tin nhắn dán Zalo/Discord gửi quán: ngày, từng món x số suất, tổng suất. */
export function shopMessage(menuDate: string, summary: readonly DishSummary[]): string {
  return [
    `Cơm trưa ${formatVnDayLabel(menuDate)}:`,
    ...summary.map((dish) => `- ${dish.dishName} x${dish.qty}`),
    `Tổng: ${totalPortions(summary)} suất`,
  ].join('\n');
}

export type RefundReason = Enums<'refund_reason'>;

/** Lý do hoàn tiền, dùng ở trang admin và tin #com-admin. */
export const REFUND_REASON_LABELS: Readonly<Record<RefundReason, string>> = {
  user_cancel: 'Người đặt hủy đơn',
  admin_cancel: 'Admin hủy đơn',
  late_payment: 'Tiền về sau khi đơn hết hạn',
  duplicate_payment: 'Chuyển trùng',
  overpaid: 'Chuyển thừa',
  underpaid_expired: 'Chuyển thiếu rồi hết hạn',
  manual: 'Hoàn tay (giao dịch không khớp)',
};
