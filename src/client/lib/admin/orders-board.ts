import type { AssignResult } from '@shared/admin-operations';
import { vnDateOf } from '@shared/time';
import type { OrderStatus } from '@shared/order-api';
import type { RefundAccount } from '@shared/refund-account';
import { isRealPaid, type RefundReason } from '@shared/shop-summary';
import type { OrderLine } from '@client/lib/orders/order-line';
import { vietQrUrl } from '@client/lib/payments/vietqr';

// Logic thuần của trang admin vận hành `/admin/orders` (PLAN mục 15.7, mockup AdminDonHang).
// Bảng gửi quán và nhãn lý do hoàn nằm ở @shared/shop-summary (cron chốt mâm dùng chung).

export {
  dishSummary,
  REFUND_REASON_LABELS,
  shopMessage,
  simulatedPaidCount,
  type DishSummary,
  type RefundReason,
} from '@shared/shop-summary';

export interface BoardMenu {
  id: number;
  menuDate: string;
  status: 'draft' | 'published' | 'closed';
  /** ISO. */
  closesAt: string;
  /** ISO; null khi chưa bấm "Cơm đã tới". */
  deliveredAt: string | null;
}

/** Dòng món của đơn (có id riêng và thông tin đổi món, Phase 11). */
export type BoardLine = OrderLine;

export interface BoardOrder {
  id: string;
  code: string;
  status: OrderStatus;
  total: number;
  paidAmount: number;
  note: string | null;
  /** ISO. */
  createdAt: string;
  /** ISO. */
  paymentExpiresAt: string;
  customerName: string;
  lines: BoardLine[];
  /** Có tiền từ giao dịch giả lập (id âm) trong các khoản đã về của đơn. */
  isSimulated: boolean;
}

export interface OrdersBoard {
  /** null khi ngày đó chưa có menu. */
  menu: BoardMenu | null;
  /** Đơn đã trả và đơn còn chờ thanh toán của menu đó (không có đơn hủy, hết hạn). */
  orders: BoardOrder[];
}

export interface PendingRefund {
  id: number;
  amount: number;
  reason: RefundReason;
  note: string | null;
  /** ISO. */
  createdAt: string;
  /** Mã đơn; null với yêu cầu hoàn tay cho giao dịch không khớp. */
  orderCode: string | null;
  /** Id giao dịch SePay gắn với dòng hoàn (tiền về muộn, chuyển trùng, hoàn tay...). */
  sepayId: number | null;
  customerName: string | null;
  /** Tài khoản chụp lại lúc tạo dòng hoàn (null nếu lúc đó chưa có). */
  snapshotAccount: RefundAccount | null;
  /** Tài khoản đang lưu trong hồ sơ người đặt (dùng khi dòng hoàn chưa có tài khoản). */
  profileAccount: RefundAccount | null;
  /** Dòng hoàn gắn giao dịch giả lập, hoặc đơn của nó có tiền giả lập (hasSimulatedPayment). */
  isSimulated: boolean;
}

/** Đơn tìm theo mã, để admin xem lại trước khi gán giao dịch vào. */
export interface OrderLookup {
  code: string;
  status: OrderStatus;
  total: number;
  paidAmount: number;
  customerName: string;
  /** Ngày mâm "YYYY-MM-DD". */
  menuDate: string;
}

export interface UnmatchedTransaction {
  sepayId: number;
  amount: number;
  content: string | null;
  code: string | null;
  /** ISO; null nếu ngân hàng không gửi. */
  transactionDate: string | null;
  referenceCode: string | null;
}

/** Đơn còn chờ thanh toán và chưa quá hạn: có thể còn thành đơn đã trả. */
function isOpenPending(order: BoardOrder, now: Date): boolean {
  return order.status === 'pending_payment' && Date.parse(order.paymentExpiresAt) > now.getTime();
}

/** Số đơn còn chờ thanh toán chưa quá hạn: tin gửi quán chưa tính, có thể còn tăng. */
export function openPendingCount(orders: readonly BoardOrder[], now: Date): number {
  return orders.filter((order) => isOpenPending(order, now)).length;
}

/** Số liệu đầu trang, chỉ tính đơn đã trả bằng tiền thật. */
export interface BoardStats {
  paidOrders: number;
  portions: number;
  /** Tiền của các đơn đã trả (đồng). */
  received: number;
}

export function boardStats(orders: readonly BoardOrder[]): BoardStats {
  const paid = orders.filter(isRealPaid);
  return {
    paidOrders: paid.length,
    portions: paid.reduce(
      (sum, order) => sum + order.lines.reduce((lineSum, line) => lineSum + line.qty, 0),
      0,
    ),
    received: paid.reduce((sum, order) => sum + order.total, 0),
  };
}

/**
 * Đơn của tab "Phát cơm": đã trả, và đơn còn chờ thanh toán chưa quá hạn (trước giờ chốt vẫn có
 * thể thành đơn đã trả). Xếp theo tên người đặt.
 */
export function deliveryOrders(orders: readonly BoardOrder[], now: Date): BoardOrder[] {
  return orders
    .filter((order) => order.status === 'paid' || isOpenPending(order, now))
    .sort((a, b) => a.customerName.localeCompare(b.customerName, 'vi'));
}

/**
 * Nút "Cơm đã tới": chỉ cho mâm hôm nay (giờ VN), sau giờ chốt, và chỉ một lần
 * (mark_menu_delivered, 012). Mâm ngày khác chưa báo thì `not_today`: không hiện nút.
 */
export type DeliveryState = 'not_today' | 'not_closed' | 'ready' | 'delivered';

export function deliveryState(
  menu: Pick<BoardMenu, 'menuDate' | 'status' | 'closesAt' | 'deliveredAt'>,
  now: Date,
): DeliveryState {
  if (menu.deliveredAt) return 'delivered';
  if (menu.menuDate !== vnDateOf(now)) return 'not_today';
  if (menu.status === 'draft' || now.getTime() < Date.parse(menu.closesAt)) return 'not_closed';
  return 'ready';
}

/** Admin hủy được đơn chưa bị hủy hoặc hết hạn (do_cancel), bất kỳ lúc nào. */
export function canAdminCancel(order: Pick<BoardOrder, 'status'>): boolean {
  return order.status === 'pending_payment' || order.status === 'paid';
}

export interface RefundTarget {
  account: RefundAccount;
  /** `snapshot`: chụp lúc tạo dòng hoàn; `profile`: lấy từ hồ sơ hiện tại. */
  source: 'snapshot' | 'profile';
}

/** Tài khoản để chuyển hoàn: bản chụp lúc tạo; chưa có thì lấy hồ sơ hiện tại; không có thì null. */
export function refundTarget(refund: PendingRefund): RefundTarget | null {
  if (refund.snapshotAccount) return { account: refund.snapshotAccount, source: 'snapshot' };
  if (refund.profileAccount) return { account: refund.profileAccount, source: 'profile' };
  return null;
}

/** Nội dung chuyển hoàn: "HOAN CMA7K2Q9"; hoàn tay không có đơn thì "HOAN GD92704". */
export function refundTransferContent(
  refund: Pick<PendingRefund, 'orderCode' | 'sepayId' | 'id'>,
): string {
  if (refund.orderCode) return `HOAN ${refund.orderCode}`;
  if (refund.sepayId !== null) return `HOAN GD${Math.abs(refund.sepayId)}`;
  return `HOAN ${refund.id}`;
}

/** QR VietQR để admin quét chuyển hoàn; null khi chưa có tài khoản nhận, hoặc là tiền giả lập. */
export function refundQrUrl(refund: PendingRefund): string | null {
  if (refund.isSimulated) return null;
  const target = refundTarget(refund);
  if (!target) return null;
  return vietQrUrl({
    bankBin: target.account.bankBin,
    accountNo: target.account.accountNo,
    accountName: target.account.accountName,
    amount: refund.amount,
    content: refundTransferContent(refund),
    template: 'compact2',
  });
}

/** Giao dịch giả lập (scripts/sepay-simulate.mjs) mang id âm. */
export function isSimulatedSepayId(sepayId: number | null): boolean {
  return sepayId !== null && sepayId < 0;
}

/**
 * Có tiền giả lập trong các giao dịch này không. Dùng "có ít nhất một" chứ không phải "tất cả":
 * đánh dấu nhầm thì admin chỉ phải kiểm tra lại; bỏ sót thì có thể chuyển tiền thật để hoàn tiền giả.
 */
export function hasSimulatedPayment(sepayIds: readonly number[]): boolean {
  return sepayIds.some((id) => id < 0);
}

/** Ghép 3 cột tài khoản (dòng hoàn hoặc hồ sơ) thành RefundAccount; thiếu cột nào thì null. */
export function accountFromColumns(
  bankBin: string | null,
  accountNo: string | null,
  accountName: string | null,
): RefundAccount | null {
  if (!bankBin || !accountNo || !accountName) return null;
  return { bankBin, accountNo, accountName };
}

const ASSIGN_RESULT_MESSAGES: Readonly<Record<AssignResult, string>> = {
  matched: 'đã đủ tiền, đơn chuyển sang Đã thanh toán.',
  underpaid: 'vẫn còn thiếu tiền, đơn chờ người đặt chuyển nốt.',
  late_payment: 'đơn đã hết hạn nên khoản này chuyển sang Cần hoàn tiền.',
  duplicate_payment: 'đơn đã trả rồi nên khoản này chuyển sang Cần hoàn tiền.',
};

/** Câu báo sau khi gán giao dịch vào đơn, theo kết quả database trả về. */
export function assignResultMessage(result: AssignResult, orderCode: string): string {
  return `Đã gán vào đơn ${orderCode}: ${ASSIGN_RESULT_MESSAGES[result]}`;
}

/**
 * Số việc còn tồn cạnh mục "Đơn hàng" (PLAN mục 15.7): cần hoàn + giao dịch chưa khớp + giao
 * dịch nghi trùng chưa xử lý.
 */
export function backlogCount(counts: {
  refunds: number;
  transactions: number;
  suspects: number;
}): number {
  return counts.refunds + counts.transactions + counts.suspects;
}

/** Giao dịch đã ghi mà giao dịch nghi trùng có vẻ giống (để admin so sánh). */
export interface SuspectMatch {
  sepayId: number;
  amount: number;
  content: string | null;
  /** ISO; null nếu ngân hàng không gửi. */
  transactionDate: string | null;
  referenceCode: string | null;
  /** Mã đơn đã khớp; null khi giao dịch đó không khớp đơn nào. */
  orderCode: string | null;
}

/**
 * Giao dịch "nghi trùng" (migration 013, 014): khác nguồn (webhook ↔ đối soát) nhưng cùng số tiền và
 * cùng mã tham chiếu hoặc giờ ngân hàng với một giao dịch đã ghi, nên chưa được ghi. Admin chọn
 * "Ghi nhận" (là khoản khác) hoặc "Bỏ qua" (đúng là trùng).
 */
export interface SuspectTransaction {
  sepayId: number;
  /** Ai đưa giao dịch này tới: webhook SePay hay cron đối soát. */
  source: 'webhook' | 'reconcile';
  amount: number;
  content: string | null;
  code: string | null;
  /** "YYYY-MM-DD HH:mm:ss" giờ VN, như SePay gửi; null nếu không có. */
  transactionDate: string | null;
  referenceCode: string | null;
  /** ISO: lúc bị giữ lại. */
  createdAt: string;
  /** null khi giao dịch đã ghi kia đã bị xoá. */
  match: SuspectMatch | null;
}
