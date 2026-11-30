import type {
  AcceptSuspectResult,
  AdminSwapBody,
  AssignResult,
  ManualRefundBody,
  RefundDto,
} from '@shared/admin-operations';
import type { Tables } from '@shared/db.types';
import { throwRpcFailure } from '../lib/rpc-error';
import type { AdminDb } from './supabase';

// Thao tác của trang admin vận hành (PLAN mục 15.7). Quy tắc nằm trong các hàm database (001, 012);
// ở đây chỉ gọi và đổi lỗi nghiệp vụ thành BusinessError.

type OrderRow = Tables<'orders'>;
type RefundRow = Tables<'refunds'>;

export function toRefundDto(refund: RefundRow): RefundDto {
  return { id: refund.id, status: refund.status, doneAt: refund.done_at };
}

/** Admin hủy đơn bất kỳ lúc nào, hoàn cả phí (do_cancel, migration 006). */
export async function adminCancelOrder(
  db: AdminDb,
  orderId: string,
  note: string | undefined,
): Promise<OrderRow> {
  const { data, error } = await db.rpc('admin_cancel_order', {
    p_order_id: orderId,
    p_note: note ?? '',
  });
  if (error) throwRpcFailure('admin_cancel_order', error);
  return data as OrderRow;
}

/**
 * Admin đổi món trên một dòng của đơn (admin_swap_order_item, migration 016). Tiền đơn giữ nguyên;
 * `adminId` lấy từ JWT đã verify, không bao giờ từ body.
 */
export async function adminSwapOrderItem(
  db: AdminDb,
  adminId: string,
  orderId: string,
  body: AdminSwapBody,
): Promise<OrderRow> {
  // Món thay: đúng một trong hai (schema đã kiểm tra); tham số không gửi thì database coi là null.
  const target =
    body.toMenuItemId === undefined
      ? { p_to_dish_id: body.toDishId }
      : { p_to_menu_item_id: body.toMenuItemId };
  const { data, error } = await db.rpc('admin_swap_order_item', {
    p_admin_id: adminId,
    p_order_id: orderId,
    p_order_item_id: body.orderItemId,
    p_qty: body.qty,
    ...target,
    p_note: body.note ?? '',
  });
  if (error) throwRpcFailure('admin_swap_order_item', error);
  return data as OrderRow;
}

/** Gán giao dịch "chưa khớp" vào đơn theo mã (admin_assign_transaction, migration 001). */
export async function assignTransaction(
  db: AdminDb,
  sepayId: number,
  orderCode: string,
): Promise<AssignResult> {
  const { data, error } = await db.rpc('admin_assign_transaction', {
    p_sepay_id: sepayId,
    p_order_code: orderCode,
  });
  if (error) throwRpcFailure('admin_assign_transaction', error);
  return data as AssignResult;
}

/** Giao dịch không khớp đơn nào → yêu cầu hoàn về tài khoản admin nhập (migration 012). */
export async function refundUnmatchedTransaction(
  db: AdminDb,
  sepayId: number,
  body: ManualRefundBody,
): Promise<RefundRow> {
  const { data, error } = await db.rpc('refund_unmatched_transaction', {
    p_sepay_id: sepayId,
    p_bank_code: body.bankBin,
    p_account_no: body.accountNo,
    p_account_name: body.accountName,
    p_note: body.note ?? '',
  });
  if (error) throwRpcFailure('refund_unmatched_transaction', error);
  return data as RefundRow;
}

/** Bỏ qua giao dịch không cần gán, không cần hoàn, kèm lý do bắt buộc (migration 012). */
export async function ignoreUnmatchedTransaction(
  db: AdminDb,
  sepayId: number,
  note: string,
): Promise<void> {
  const { error } = await db.rpc('ignore_unmatched_transaction', {
    p_sepay_id: sepayId,
    p_note: note,
  });
  if (error) throwRpcFailure('ignore_unmatched_transaction', error);
}

/** Đánh dấu đã chuyển hoàn (migration 012): chỉ từ "chờ" sang "đã hoàn". */
export async function markRefundDone(db: AdminDb, refundId: number): Promise<RefundRow> {
  const { data, error } = await db.rpc('mark_refund_done', { p_refund_id: refundId });
  if (error) throwRpcFailure('mark_refund_done', error);
  return data as RefundRow;
}

/** "Ghi nhận" giao dịch nghi trùng: đúng là khoản khác → ghi như giao dịch thường (migration 014). */
export interface SuspectDecision {
  sepayId: number;
  /** Admin đang thao tác: lấy từ JWT đã verify, không bao giờ từ body (CLAUDE.md quy tắc 3). */
  adminId: string;
  note: string;
}

export async function acceptSuspectTransaction(
  db: AdminDb,
  { sepayId, adminId, note }: SuspectDecision,
): Promise<AcceptSuspectResult> {
  const { data, error } = await db.rpc('accept_suspect_transaction', {
    p_sepay_id: sepayId,
    p_admin_id: adminId,
    p_note: note,
  });
  if (error) throwRpcFailure('accept_suspect_transaction', error);
  return data as AcceptSuspectResult;
}

/** "Bỏ qua" giao dịch nghi trùng: đúng là trùng, kèm lý do bắt buộc (migration 014). */
export async function dismissSuspectTransaction(
  db: AdminDb,
  { sepayId, adminId, note }: SuspectDecision,
): Promise<void> {
  const { error } = await db.rpc('dismiss_suspect_transaction', {
    p_sepay_id: sepayId,
    p_admin_id: adminId,
    p_note: note,
  });
  if (error) throwRpcFailure('dismiss_suspect_transaction', error);
}
