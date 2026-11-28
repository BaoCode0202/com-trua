import { ERROR_CODES, errorMessage, type ErrorMessageContext } from '@shared/errors';
import { ApiError } from '@client/lib/api';
import { describeError } from '@client/lib/describe-error';

// Phân loại lỗi khi bấm "Đặt cơm thôi!" thành cách giao diện phản ứng (PLAN mục 10, 15.9).

export type CheckoutFailure =
  /** Dialog "Ối! <món> vừa hết suất": bỏ món khỏi mâm rồi hỏi đặt tiếp. */
  | { kind: 'sold-out'; menuItemId: number | null }
  /** Dialog "Bạn còn một đơn chưa thanh toán". */
  | { kind: 'pending-order' }
  /** Mâm vừa chốt hoặc quán vừa nghỉ: báo rồi tải lại menu. */
  | { kind: 'menu-changed'; message: string }
  /** Mất mạng: toast có nút "Thử lại". */
  | { kind: 'retryable'; message: string }
  | { kind: 'message'; message: string };

const MENU_CHANGED_CODES: ReadonlySet<string> = new Set([
  ERROR_CODES.MENU_NOT_OPEN,
  ERROR_CODES.SHOP_CLOSED,
]);

export function classifyCheckoutError(
  error: unknown,
  context: ErrorMessageContext,
): CheckoutFailure {
  if (!(error instanceof ApiError)) return { kind: 'message', message: describeError(error) };

  if (error.code === ERROR_CODES.SOLD_OUT) {
    return { kind: 'sold-out', menuItemId: error.details.menuItemId ?? null };
  }
  if (error.code === ERROR_CODES.HAS_PENDING_ORDER) return { kind: 'pending-order' };
  if (MENU_CHANGED_CODES.has(error.code)) {
    return { kind: 'menu-changed', message: errorMessage(error.code) };
  }
  if (error.code === ERROR_CODES.NETWORK_ERROR) {
    return { kind: 'retryable', message: errorMessage(error.code) };
  }
  return { kind: 'message', message: errorMessage(error.code, context) };
}
