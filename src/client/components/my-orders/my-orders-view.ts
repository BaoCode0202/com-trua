import { maskAccountNo } from '@shared/bank-account';
import { findBankByBin } from '@shared/banks';
import { formatVnd } from '@shared/money';
import type { RefundAccount } from '@shared/refund-account';
import { formatVnClock, vnDateOf } from '@shared/time';
import { portionTotal } from '@client/components/order/payment-copy';
import {
  displayStatus,
  refundOnCancel,
  type MyOrder,
  type MyOrdersFilter,
} from '@client/lib/orders/my-orders';

// Câu chữ và luật hiển thị (thuần) của trang "Đơn của tôi" (PLAN mục 15.5, mockup DonCuaToi).

/** Tham số trên URL giữ bộ lọc đang chọn: `/my-orders?tab=active`. */
export const FILTER_PARAM = 'tab';

/** Đọc bộ lọc từ URL; giá trị lạ hoặc không có thì là "Tất cả". */
export function filterFromParam(value: string | null): MyOrdersFilter {
  return value === 'active' || value === 'refund' ? value : 'all';
}

/** Tham số URL mới khi chọn bộ lọc: giữ các tham số khác, "Tất cả" thì bỏ hẳn `tab`. */
export function withFilterParam(params: URLSearchParams, filter: MyOrdersFilter): URLSearchParams {
  const next = new URLSearchParams(params);
  if (filter === 'all') next.delete(FILTER_PARAM);
  else next.set(FILTER_PARAM, filter);
  return next;
}

export interface OrderMeta {
  /** Bản đầy đủ (desktop): "Đặt lúc 09:38 · chốt mâm 10:00". */
  full: string;
  /** Bản gọn (mobile): "Đặt lúc 09:38". */
  short: string;
}

function sameMeta(text: string): OrderMeta {
  return { full: text, short: text };
}

/**
 * Dòng nhỏ cạnh mã đơn. Database không lưu giờ hủy và lý do hủy nên đơn đã hủy chỉ ghi giờ đặt;
 * `deliveryTime` ("11:45") là giờ giao trong Cài đặt, null nếu chưa đặt.
 */
export function orderMeta(order: MyOrder, now: Date, deliveryTime: string | null): OrderMeta {
  const orderedAt = `Đặt lúc ${formatVnClock(order.createdAt)}`;
  switch (displayStatus(order, now)) {
    case 'pending':
      return {
        full: `${orderedAt} · chốt mâm ${formatVnClock(order.menuClosesAt)}`,
        short: orderedAt,
      };
    case 'paid':
      return deliveryTime
        ? { full: `${orderedAt} · cơm về ${deliveryTime}`, short: `Cơm về ${deliveryTime}` }
        : sameMeta(orderedAt);
    case 'delivered':
      return sameMeta(
        order.deliveredAt ? `Cơm tới lúc ${formatVnClock(order.deliveredAt)}` : orderedAt,
      );
    case 'expired':
      return sameMeta('Chưa thanh toán kịp');
    case 'cancelled':
      return sameMeta(orderedAt);
  }
}

export interface EmptyCopy {
  /** Dòng viết tay phía trên. */
  hand: string;
  title: string;
}

/** Chưa có đơn nào (mockup), hoặc có đơn mà bộ lọc đang chọn không còn đơn nào. */
export function emptyCopy(filter: MyOrdersFilter, hasAnyOrder: boolean): EmptyCopy {
  if (!hasAnyOrder || filter === 'all') {
    return { hand: 'Bát còn trống trơn,', title: 'Đặt mâm đầu tiên thôi!' };
  }
  if (filter === 'active') {
    return { hand: 'Không có đơn nào đang chờ,', title: 'Mâm nào cũng xong xuôi cả rồi.' };
  }
  return { hand: 'Chưa hủy đơn nào,', title: 'Không có khoản hoàn tiền nào.' };
}

export interface RefundAccountView {
  /** Tên ngắn của ngân hàng ("Vietcombank"); BIN lạ thì hiện luôn BIN. */
  bankName: string;
  /** "•••• 6789". */
  maskedNo: string;
  accountName: string;
}

export function refundAccountView(account: RefundAccount): RefundAccountView {
  return {
    bankName: findBankByBin(account.bankBin)?.shortName ?? account.bankBin,
    maskedNo: maskAccountNo(account.accountNo),
    accountName: account.accountName,
  };
}

/** Tiền hoàn về đâu: "Vietcombank •••• 6789 · NGUYEN VAN TRUNG". */
export function refundDestination(account: RefundAccount): string {
  const view = refundAccountView(account);
  return `${view.bankName} ${view.maskedNo} · ${view.accountName}`;
}

/** Tiêu đề hộp hủy có hoàn tiền; số tiền chưa rõ (đơn vừa đổi, đang tải lại) thì nói chung. */
export function refundDialogTitle(refund: number): string {
  return refund > 0 ? `Hủy đơn và nhận lại ${formatVnd(refund)}` : 'Hủy đơn và nhận lại tiền';
}

/** Người đặt tự hủy thì không hoàn phí dịch vụ (PLAN mục 15.5); đơn không có phí thì null. */
export function serviceFeeNote(order: Pick<MyOrder, 'serviceFee'>): string | null {
  return order.serviceFee > 0
    ? `Phí dịch vụ ${formatVnd(order.serviceFee)} không được hoàn lại.`
    : null;
}

/** Câu giải thích của hộp "Hủy đơn CMxxxx?" khi không có tiền phải hoàn. */
export function unpaidCancelDescription(order: Pick<MyOrder, 'paidAmount' | 'lines'>): string {
  const portions = `Hủy xong, ${portionTotal(order.lines)} suất sẽ được trả lại mâm cho mọi người.`;
  if (order.paidAmount === 0) return `Đơn chưa thanh toán. ${portions}`;
  // Đã chuyển nhưng chưa quá phí dịch vụ: không còn gì để hoàn.
  return `${portions} Số tiền đã chuyển chỉ đủ phí dịch vụ nên không có khoản hoàn.`;
}

/** Câu giải thích của hộp hủy khi đã có tài khoản nhận hoàn: nói rõ tiền về đâu. */
export function refundCancelDescription(order: MyOrder, account: RefundAccount): string {
  return `Bạn nhận lại ${formatVnd(refundOnCancel(order))}, tiền về ${refundDestination(account)}.`;
}

export interface ToastCopy {
  title: string;
  description?: string;
}

/** Toast sau khi hủy xong; có tiền hoàn thì nhắc tiền sẽ về tài khoản. */
export function cancelledToast(order: MyOrder): ToastCopy {
  const title = `Đã hủy đơn ${order.code}`;
  const refund = refundOnCancel(order);
  if (refund === 0) return { title };
  return { title, description: `${formatVnd(refund)} tiền hoàn sẽ về tài khoản của bạn.` };
}

/** Số bữa (số ngày có đơn đã thanh toán) trong tháng hiện tại, đi cùng `monthTotal`. */
export function monthMeals(orders: readonly MyOrder[], now: Date): number {
  const monthPrefix = vnDateOf(now).slice(0, 7);
  const days = new Set(
    orders
      .filter((order) => order.status === 'paid' && order.menuDate.startsWith(monthPrefix))
      .map((order) => order.menuDate),
  );
  return days.size;
}

/** Còn đơn chờ thanh toán (còn hạn): trang cần đồng hồ chạy từng giây. */
export function hasLivePendingOrder(orders: readonly MyOrder[], now: Date): boolean {
  return orders.some((order) => displayStatus(order, now) === 'pending');
}
