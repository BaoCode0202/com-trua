import type { AcceptSuspectResult, AssignResult } from '@shared/admin-operations';
import { bankShortName } from '@shared/banks';
import { formatVnd } from '@shared/money';
import type { RefundAccount } from '@shared/refund-account';
import { formatVnClock, formatVnShortDate, vnDateOf } from '@shared/time';
import { ERROR_CODES } from '@shared/errors';
import type { OrderStatus } from '@shared/order-api';
import {
  refundTarget,
  refundTransferContent,
  type BoardLine,
  type BoardMenu,
  type BoardOrder,
  type OrderLookup,
  type PendingRefund,
  type SuspectTransaction,
} from '@client/lib/admin/orders-board';
import { ApiError } from '@client/lib/api';
import type { ToastKind } from '@client/lib/toast-kinds';

// Câu chữ và luật hiển thị (thuần) của trang /admin/orders (PLAN mục 15.7, mockup AdminDonHang).

export const ORDERS_TABS = ['shop', 'delivery', 'refunds', 'transactions'] as const;
export type OrdersTab = (typeof ORDERS_TABS)[number];

export const DATE_PARAM = 'date';
export const TAB_PARAM = 'tab';
const DEFAULT_TAB: OrdersTab = 'shop';

/** Tab đang mở lấy từ `?tab=`; thiếu hoặc lạ thì là "Gửi quán". */
export function tabFromParam(value: string | null): OrdersTab {
  return ORDERS_TABS.find((tab) => tab === value) ?? DEFAULT_TAB;
}

export interface OrdersLocation {
  date: string;
  tab: OrdersTab;
}

/**
 * Tham số URL mới: giữ các tham số khác; hôm nay thì bỏ `date`, tab "Gửi quán" thì bỏ `tab`
 * cho đường dẫn gọn.
 */
export function withOrdersParams(
  params: URLSearchParams,
  next: OrdersLocation,
  today: string,
): URLSearchParams {
  const result = new URLSearchParams(params);
  if (next.date === today) result.delete(DATE_PARAM);
  else result.set(DATE_PARAM, next.date);
  if (next.tab === DEFAULT_TAB) result.delete(TAB_PARAM);
  else result.set(TAB_PARAM, next.tab);
  return result;
}

const TAB_LABELS: Readonly<Record<OrdersTab, string>> = {
  shop: 'Gửi quán',
  delivery: 'Phát cơm',
  refunds: 'Cần hoàn tiền',
  transactions: 'Giao dịch chưa khớp',
};

export interface BacklogCounts {
  /** undefined khi đang tải hoặc tải lỗi. */
  refunds: number | undefined;
  transactions: number | undefined;
}

/** Nhãn tab như mockup: hai tab việc tồn kèm số ("Cần hoàn tiền (2)"), chưa biết số thì không kèm. */
export function tabLabel(tab: OrdersTab, counts: BacklogCounts): string {
  const count =
    tab === 'refunds' ? counts.refunds : tab === 'transactions' ? counts.transactions : undefined;
  return count === undefined ? TAB_LABELS[tab] : `${TAB_LABELS[tab]} (${count})`;
}

/** "Thịt rang cháy cạnh ×1, Gà rang gừng ×2". */
export function linesText(lines: readonly Pick<BoardLine, 'dishName' | 'qty'>[]): string {
  return lines.map((line) => `${line.dishName} ×${line.qty}`).join(', ');
}

/** "09:47 · 30/11" (giờ VN). */
export function formatVnDateTime(iso: string): string {
  return `${formatVnClock(iso)} · ${formatVnShortDate(vnDateOf(new Date(iso)))}`;
}

/** Admin hủy thì hoàn cả phí: phần đã trả cho chính đơn (refundable_on_cancel, migration 006). */
export function adminRefundAmount(order: Pick<BoardOrder, 'paidAmount' | 'total'>): number {
  return Math.max(Math.min(order.paidAmount, order.total), 0);
}

/** Câu giải thích trong hộp admin hủy đơn. */
interface CancelTarget extends Pick<BoardOrder, 'paidAmount' | 'total'> {
  lines: readonly Pick<BoardLine, 'qty'>[];
}

export function adminCancelDescription(order: CancelTarget): string {
  const portions = order.lines.reduce((sum, line) => sum + line.qty, 0);
  const released = `${portions} suất được trả lại mâm.`;
  const refund = adminRefundAmount(order);
  if (refund === 0) return `Đơn chưa nhận đồng nào. Hủy xong, ${released}`;
  return `Đơn đã nhận ${formatVnd(refund)}. Hủy xong, ${released} Khoản này (gồm cả phí dịch vụ) chuyển sang tab "Cần hoàn tiền" để bạn chuyển trả.`;
}

/**
 * Người nhận hoàn: người đặt; hoàn tay cho giao dịch không khớp không gắn người dùng thì lấy tên
 * chủ tài khoản admin đã nhập.
 */
export function refundWho(refund: PendingRefund): string {
  return (
    refund.customerName ?? refundTarget(refund)?.account.accountName ?? 'Không rõ người chuyển'
  );
}

/** "đơn CMJ8N2VA", hoặc "GD 92704" với yêu cầu hoàn tay không gắn đơn. */
export function refundSource(refund: Pick<PendingRefund, 'orderCode' | 'sepayId'>): string | null {
  if (refund.orderCode) return `đơn ${refund.orderCode}`;
  if (refund.sepayId !== null) return `GD ${refund.sepayId}`;
  return null;
}

/** "Vietcombank · 0123456789 · NGUYEN VAN A" (admin cần đủ số để chuyển tay khi QR lỗi). */
export function accountLine(account: RefundAccount): string {
  return `${bankShortName(account.bankBin)} · ${account.accountNo} · ${account.accountName}`;
}

/** Vì sao nút "Cơm đã tới" chưa bấm được (deliveryState = 'not_closed'). */
export function deliveryHint(menu: Pick<BoardMenu, 'status' | 'closesAt'>): string {
  if (menu.status === 'draft') return 'Menu còn nháp, chưa có ai đặt.';
  return `Bấm được sau giờ chốt ${formatVnClock(menu.closesAt)}.`;
}

/** Gán khớp đủ tiền là tin vui; các kết quả còn lại admin cần để ý thêm. */
export function assignToastKind(result: AssignResult): ToastKind {
  return result === 'matched' ? 'success' : 'warning';
}

/** Ghi chú tuỳ chọn: bỏ khoảng trắng thừa, rỗng thì không gửi. */
export function optionalNote(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

/** Ô QR của một dòng hoàn: giả lập (không QR, không chuyển), chưa có tài khoản, hoặc có QR. */
export type RefundQrMode = 'simulated' | 'no_account' | 'qr';

/** Giả lập xét trước: dòng giả lập không bao giờ hiện "Chưa có tài khoản" hay QR. */
export function refundQrMode(refund: PendingRefund): RefundQrMode {
  if (refund.isSimulated) return 'simulated';
  return refundTarget(refund) ? 'qr' : 'no_account';
}

export interface ConfirmCopy {
  title: string;
  description: string;
  confirmLabel: string;
}

/** Hộp "Đã hoàn": dòng giả lập chỉ là dọn dòng thử; dòng thật nói rõ tiền đã về đâu. */
export function refundDoneCopy(refund: PendingRefund): ConfirmCopy {
  const amount = formatVnd(refund.amount);
  if (refund.isSimulated) {
    return {
      title: 'Dọn dòng hoàn giả lập?',
      description: `Khoản ${amount} này đến từ giao dịch giả lập: không chuyển tiền thật. Bấm để bỏ dòng thử khỏi danh sách.`,
      confirmLabel: 'Dọn dòng',
    };
  }
  const target = refundTarget(refund);
  const destination = target
    ? `Tiền về ${accountLine(target.account)}, nội dung "${refundTransferContent(refund)}".`
    : 'Dòng này chưa có tài khoản nhận: chỉ bấm khi bạn đã trả lại tiền theo cách khác.';
  return {
    title: `Đã chuyển xong ${amount} cho ${refundWho(refund)}?`,
    description: `${destination} Dòng này sẽ rời danh sách Cần hoàn tiền.`,
    confirmLabel: 'Đã hoàn',
  };
}

/** Tên riêng của nút "Đã hoàn" trên từng dòng (nhiều dòng cùng người, cùng số tiền). */
export function refundDoneLabel(refund: PendingRefund): string {
  const kind = refund.isSimulated ? 'Đã hoàn (giả lập)' : 'Đã hoàn';
  const source = refundSource(refund);
  const base = `${kind} ${formatVnd(refund.amount)} cho ${refundWho(refund)}`;
  return source ? `${base} · ${source}` : base;
}

const ORDER_STATUS_TEXT: Readonly<Record<OrderStatus, string>> = {
  pending_payment: 'chờ thanh toán',
  paid: 'đã thanh toán',
  cancelled: 'đã hủy',
  expired: 'hết hạn',
};

/** "Đơn của Trung Nguyễn · mâm 30/11 · tổng 124.000đ · đã trả 0đ · chờ thanh toán". */
export function assignOrderSummary(order: OrderLookup): string {
  const parts = [`Đơn của ${order.customerName}`];
  if (order.menuDate) parts.push(`mâm ${formatVnShortDate(order.menuDate)}`);
  parts.push(
    `tổng ${formatVnd(order.total)}`,
    `đã trả ${formatVnd(order.paidAmount)}`,
    ORDER_STATUS_TEXT[order.status],
  );
  return parts.join(' · ');
}

/**
 * Cảnh báo trước khi gán khi tiền không trả cho đơn như mong đợi (như apply_payment): đơn đã hủy,
 * hết hạn hay đã trả thì khoản này sang Cần hoàn tiền; chưa đủ thì đơn vẫn thiếu; thừa thì phần
 * thừa sang Cần hoàn tiền. Vừa đủ thì không cần cảnh báo (null).
 */
export function assignWarning(amount: number, order: OrderLookup): string | null {
  if (order.status === 'cancelled' || order.status === 'expired') {
    return `Đơn ${ORDER_STATUS_TEXT[order.status]} nên khoản này sẽ chuyển sang Cần hoàn tiền.`;
  }
  if (order.status === 'paid') {
    return 'Đơn đã trả đủ rồi nên khoản này sẽ chuyển sang Cần hoàn tiền.';
  }
  const due = Math.max(order.total - order.paidAmount, 0);
  if (amount < due) return `Khoản này chưa đủ: đơn vẫn còn thiếu ${formatVnd(due - amount)}.`;
  if (amount > due) {
    return `Đơn sẽ đủ tiền; phần thừa ${formatVnd(amount - due)} chuyển sang Cần hoàn tiền.`;
  }
  return null;
}

// Lỗi "hết đường": thử lại cũng vô ích (dòng đã xử lý, đơn không còn) nên đóng hộp sau toast.
const TERMINAL_ERROR_CODES: ReadonlySet<string> = new Set([
  ERROR_CODES.REFUND_ALREADY_DONE,
  ERROR_CODES.REFUND_NOT_FOUND,
  ERROR_CODES.NOT_CANCELLABLE,
  ERROR_CODES.ORDER_NOT_FOUND,
  ERROR_CODES.TX_NOT_ASSIGNABLE,
  ERROR_CODES.SUSPECT_NOT_FOUND,
  ERROR_CODES.SUSPECT_RESOLVED,
]);

export function isTerminalError(error: unknown): boolean {
  return error instanceof ApiError && TERMINAL_ERROR_CODES.has(error.code);
}

const SEPAY_TIME = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/;

/**
 * Giờ ngân hàng của giao dịch nghi trùng: chuỗi SePay "2026-11-30 09:47:12" (đã là giờ VN) thành
 * "09:47 · 30/11". Dạng lạ thì hiện nguyên chuỗi; không có thì "—".
 */
export function formatSepayTime(raw: string | null): string {
  if (!raw) return '—';
  const match = SEPAY_TIME.exec(raw);
  if (!match) return raw;
  const [, , month, day, hour, minute] = match;
  return `${hour}:${minute} · ${day}/${month}`;
}

export const SUSPECT_SOURCE_LABELS: Readonly<Record<SuspectTransaction['source'], string>> = {
  webhook: 'Webhook SePay',
  reconcile: 'Đối soát SePay',
};

/** Giao dịch đã ghi đến từ nguồn kia (webhook ↔ đối soát): đó là lý do hai bản cùng tồn tại. */
export function otherSource(source: SuspectTransaction['source']): SuspectTransaction['source'] {
  return source === 'webhook' ? 'reconcile' : 'webhook';
}

/** Hai giờ cùng phút (giờ VN)? Giờ SePay là chuỗi giờ VN, giờ đã ghi là ISO. */
function sameBankMinute(raw: string | null, iso: string | null): boolean {
  if (!raw || !iso || Number.isNaN(Date.parse(iso))) return false;
  return formatSepayTime(raw) === formatVnDateTime(iso);
}

/** Một dòng giải thích vì sao app giữ lại giao dịch này, nói rõ trùng ở đâu nếu biết. */
export function suspectReason(suspect: SuspectTransaction): string {
  const match = suspect.match;
  let sameWhat = 'mã tham chiếu hoặc giờ ngân hàng';
  if (match && suspect.referenceCode && suspect.referenceCode === match.referenceCode) {
    sameWhat = 'mã tham chiếu';
  } else if (match && sameBankMinute(suspect.transactionDate, match.transactionDate)) {
    sameWhat = 'giờ ngân hàng';
  }
  return `Cùng số tiền và cùng ${sameWhat} với một khoản đã ghi từ ${SUSPECT_SOURCE_LABELS[otherSource(suspect.source)]}. App chưa ghi khoản này để không cộng tiền hai lần.`;
}

export interface ToastCopy {
  kind: ToastKind;
  title: string;
  description?: string;
}

/** Toast sau "Ghi nhận (là khoản khác)": database ghi như một giao dịch mới, kết quả tuỳ đơn. */
export function acceptSuspectToast(result: AcceptSuspectResult, sepayId: number): ToastCopy {
  const title = `Đã ghi nhận GD ${sepayId}`;
  switch (result) {
    case 'matched':
      return { kind: 'success', title, description: 'Khớp đơn, đơn đã đủ tiền.' };
    case 'underpaid':
      return { kind: 'warning', title, description: 'Khớp đơn nhưng đơn vẫn còn thiếu tiền.' };
    case 'late_payment':
      return {
        kind: 'warning',
        title,
        description: 'Đơn đã hết hạn nên khoản này chuyển sang Cần hoàn tiền.',
      };
    case 'duplicate_payment':
      return {
        kind: 'warning',
        title,
        description: 'Đơn đã trả rồi nên khoản này chuyển sang Cần hoàn tiền.',
      };
    case 'no_order':
      return {
        kind: 'info',
        title,
        description: 'Không khớp đơn nào, giờ nằm trong danh sách Giao dịch chưa khớp.',
      };
    case 'duplicate':
      return {
        kind: 'neutral',
        title: `GD ${sepayId} đã được ghi từ trước`,
        description: 'Không ghi thêm lần nữa.',
      };
  }
}
