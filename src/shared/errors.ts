// Mã lỗi dùng chung cho Worker và FE, kèm câu hiển thị (PLAN mục 10).
// Mã lỗi nghiệp vụ của các phase sau (đặt đơn, thanh toán...) bổ sung khi tới phase đó.
export const ERROR_CODES = {
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  /** Chỉ phía trình duyệt: không gọi được tới Worker. */
  NETWORK_ERROR: 'NETWORK_ERROR',
  MENU_NOT_FOUND: 'MENU_NOT_FOUND',
  MENU_NOT_DRAFT: 'MENU_NOT_DRAFT',
  MENU_PAST_CUTOFF: 'MENU_PAST_CUTOFF',
  MENU_EMPTY: 'MENU_EMPTY',
  MENU_NOT_OPEN: 'MENU_NOT_OPEN',
  MENU_SHOP_CLOSED: 'MENU_SHOP_CLOSED',
  /** Sửa món của menu đã chốt hoặc ngày đã qua (trigger ở migration 008). */
  MENU_READ_ONLY: 'MENU_READ_ONLY',
  // Đặt và hủy đơn (create_order, cancel_order).
  SHOP_CLOSED: 'SHOP_CLOSED',
  INVALID_QTY: 'INVALID_QTY',
  TOO_MANY_ORDERS: 'TOO_MANY_ORDERS',
  HAS_PENDING_ORDER: 'HAS_PENDING_ORDER',
  /** Database báo `SOLD_OUT:<id món trong menu>`; API trả `details.menuItemId`. */
  SOLD_OUT: 'SOLD_OUT',
  NOT_CANCELLABLE: 'NOT_CANCELLABLE',
  NEED_REFUND_ACCOUNT: 'NEED_REFUND_ACCOUNT',
  /** Worker: gọi API quá nhanh (Workers Rate Limiting). */
  RATE_LIMITED: 'RATE_LIMITED',
  // Admin vận hành (migration 001, 012).
  TX_NOT_ASSIGNABLE: 'TX_NOT_ASSIGNABLE',
  ORDER_NOT_FOUND: 'ORDER_NOT_FOUND',
  REFUND_NOT_FOUND: 'REFUND_NOT_FOUND',
  REFUND_ALREADY_DONE: 'REFUND_ALREADY_DONE',
  MENU_NOT_TODAY: 'MENU_NOT_TODAY',
  MENU_NOT_CLOSED: 'MENU_NOT_CLOSED',
  MENU_ALREADY_DELIVERED: 'MENU_ALREADY_DELIVERED',
  NOTE_REQUIRED: 'NOTE_REQUIRED',
  SUSPECT_NOT_FOUND: 'SUSPECT_NOT_FOUND',
  SUSPECT_RESOLVED: 'SUSPECT_RESOLVED',
  // Admin đổi món trên đơn (migration 016).
  ORDER_ITEM_NOT_FOUND: 'ORDER_ITEM_NOT_FOUND',
  ORDER_NOT_SWAPPABLE: 'ORDER_NOT_SWAPPABLE',
  SWAP_TARGET_NOT_FOUND: 'SWAP_TARGET_NOT_FOUND',
  SWAP_SAME_DISH: 'SWAP_SAME_DISH',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// Mã lỗi mà các hàm trong database "raise exception" (migration 001, 007, 008). Worker trả nguyên
// cho FE; khi admin ghi thẳng vào bảng thì supabase-js trả về trong `message` của lỗi.
const RPC_ERROR_CODES: ReadonlySet<string> = new Set<ErrorCode>([
  ERROR_CODES.MENU_NOT_FOUND,
  ERROR_CODES.MENU_NOT_DRAFT,
  ERROR_CODES.MENU_PAST_CUTOFF,
  ERROR_CODES.MENU_EMPTY,
  ERROR_CODES.MENU_NOT_OPEN,
  ERROR_CODES.MENU_SHOP_CLOSED,
  ERROR_CODES.MENU_READ_ONLY,
  ERROR_CODES.SHOP_CLOSED,
  ERROR_CODES.INVALID_QTY,
  ERROR_CODES.TOO_MANY_ORDERS,
  ERROR_CODES.HAS_PENDING_ORDER,
  ERROR_CODES.NOT_CANCELLABLE,
  ERROR_CODES.NEED_REFUND_ACCOUNT,
  ERROR_CODES.TX_NOT_ASSIGNABLE,
  ERROR_CODES.ORDER_NOT_FOUND,
  ERROR_CODES.REFUND_NOT_FOUND,
  ERROR_CODES.REFUND_ALREADY_DONE,
  ERROR_CODES.MENU_NOT_TODAY,
  ERROR_CODES.MENU_NOT_CLOSED,
  ERROR_CODES.MENU_ALREADY_DELIVERED,
  ERROR_CODES.NOTE_REQUIRED,
  ERROR_CODES.SUSPECT_NOT_FOUND,
  ERROR_CODES.SUSPECT_RESOLVED,
  ERROR_CODES.ORDER_ITEM_NOT_FOUND,
  ERROR_CODES.ORDER_NOT_SWAPPABLE,
  ERROR_CODES.SWAP_TARGET_NOT_FOUND,
  ERROR_CODES.SWAP_SAME_DISH,
]);

const SOLD_OUT_MESSAGE = /^SOLD_OUT:([1-9]\d{0,15})$/;

/** Lỗi nghiệp vụ đọc được từ thông báo lỗi của RPC. */
export interface RpcBusinessError {
  code: ErrorCode;
  /** Chỉ có với SOLD_OUT: món trong menu vừa hết suất. */
  menuItemId?: number;
}

/** Lỗi nghiệp vụ từ thông báo lỗi của RPC; null nếu là lỗi khác (lỗi hệ thống). */
export function parseRpcError(message: string): RpcBusinessError | null {
  const soldOut = SOLD_OUT_MESSAGE.exec(message);
  if (soldOut) return { code: ERROR_CODES.SOLD_OUT, menuItemId: Number(soldOut[1]) };
  return RPC_ERROR_CODES.has(message) ? { code: message as ErrorCode } : null;
}

/** Như parseRpcError nhưng chỉ lấy mã. */
export function errorCodeFromRpcMessage(message: string): ErrorCode | null {
  return parseRpcError(message)?.code ?? null;
}

const GENERIC_MESSAGE = 'Có lỗi xảy ra, bạn thử lại sau ít phút nhé.';

/** Số lấy từ Cài đặt để câu báo lỗi nói đúng giới hạn hiện tại. */
export interface ErrorMessageContext {
  maxQtyPerOrder?: number;
  maxOrdersPerDay?: number;
}

type MessageBuilder = (context: ErrorMessageContext) => string;

const MESSAGE_BUILDERS: Readonly<Partial<Record<string, MessageBuilder>>> = {
  [ERROR_CODES.INVALID_QTY]: ({ maxQtyPerOrder }) =>
    maxQtyPerOrder
      ? `Mỗi đơn tối đa ${maxQtyPerOrder} suất thôi nhé.`
      : 'Số suất trong đơn chưa hợp lệ, bạn xem lại mâm nhé.',
  [ERROR_CODES.TOO_MANY_ORDERS]: ({ maxOrdersPerDay }) =>
    maxOrdersPerDay
      ? `Hôm nay bạn đặt đủ ${maxOrdersPerDay} đơn rồi.`
      : 'Hôm nay bạn đặt đủ số đơn rồi.',
};

const MESSAGES: Readonly<Partial<Record<string, string>>> = {
  [ERROR_CODES.UNAUTHORIZED]: 'Phiên đăng nhập đã hết, bạn đăng nhập lại nhé.',
  [ERROR_CODES.FORBIDDEN]: 'Bạn không có quyền làm việc này.',
  [ERROR_CODES.NOT_FOUND]:
    'Không còn thấy dữ liệu này nữa, có thể vừa bị đổi ở nơi khác. Bạn tải lại trang nhé.',
  [ERROR_CODES.NETWORK_ERROR]: 'Mất kết nối mạng',
  [ERROR_CODES.MENU_NOT_FOUND]: 'Không tìm thấy menu này, bạn tải lại trang nhé.',
  [ERROR_CODES.MENU_NOT_DRAFT]: 'Menu này đã publish rồi.',
  [ERROR_CODES.MENU_PAST_CUTOFF]: 'Đã quá giờ chốt của ngày này nên không publish được nữa.',
  [ERROR_CODES.MENU_EMPTY]:
    'Menu chưa có món nào đang bán (đang bật và còn suất). Thêm hoặc bật ít nhất một món rồi publish nhé.',
  [ERROR_CODES.MENU_NOT_OPEN]: 'Mâm đã chốt rồi, hẹn mai nhé!',
  [ERROR_CODES.MENU_SHOP_CLOSED]: 'Quán đang tắt nhận đơn trong Cài đặt. Bật lại rồi publish nhé.',
  [ERROR_CODES.MENU_READ_ONLY]:
    'Menu này đã chốt hoặc đã qua ngày nên không sửa được nữa. Bạn tải lại trang nhé.',
  [ERROR_CODES.SHOP_CLOSED]: 'Hôm nay quán nghỉ rồi, hẹn bạn hôm khác nhé!',
  [ERROR_CODES.HAS_PENDING_ORDER]:
    'Bạn còn một đơn chưa thanh toán. Thanh toán hoặc hủy đơn đó trước khi đặt mâm mới nhé.',
  [ERROR_CODES.SOLD_OUT]: 'Có món vừa hết suất, bạn xem lại mâm nhé.',
  [ERROR_CODES.NOT_CANCELLABLE]: 'Đơn này không hủy được nữa rồi.',
  [ERROR_CODES.NEED_REFUND_ACCOUNT]:
    'Đơn này đã có tiền chuyển vào, cần tài khoản nhận hoàn tiền rồi mới hủy được.',
  [ERROR_CODES.RATE_LIMITED]: 'Từ từ thôi, thử lại sau ít giây nhé.',
  [ERROR_CODES.TX_NOT_ASSIGNABLE]:
    'Giao dịch này đã được xử lý rồi (đã gán, đã tạo yêu cầu hoàn hoặc đã bỏ qua). Bạn tải lại trang nhé.',
  [ERROR_CODES.ORDER_NOT_FOUND]: 'Không có đơn nào mang mã này. Bạn xem lại mã đơn nhé.',
  [ERROR_CODES.REFUND_NOT_FOUND]: 'Không tìm thấy dòng hoàn tiền này, bạn tải lại trang nhé.',
  [ERROR_CODES.REFUND_ALREADY_DONE]: 'Dòng này đã được đánh dấu là đã hoàn rồi.',
  [ERROR_CODES.MENU_NOT_TODAY]: 'Chỉ báo cơm tới cho mâm hôm nay thôi nhé.',
  [ERROR_CODES.MENU_NOT_CLOSED]: 'Mâm chưa chốt nên chưa báo cơm tới được.',
  [ERROR_CODES.MENU_ALREADY_DELIVERED]: 'Đã báo cơm tới cho mâm này rồi.',
  [ERROR_CODES.NOTE_REQUIRED]: 'Ghi lý do rồi mới bỏ qua được nhé.',
  [ERROR_CODES.SUSPECT_NOT_FOUND]:
    'Không còn thấy giao dịch nghi trùng này, bạn tải lại trang nhé.',
  [ERROR_CODES.SUSPECT_RESOLVED]:
    'Giao dịch nghi trùng này đã được xử lý rồi. Bạn tải lại trang nhé.',
  [ERROR_CODES.ORDER_ITEM_NOT_FOUND]:
    'Món này không còn trong đơn nữa, có thể vừa được đổi. Bạn tải lại trang nhé.',
  [ERROR_CODES.ORDER_NOT_SWAPPABLE]: 'Đơn đã hủy hoặc hết hạn nên không đổi món được nữa.',
  [ERROR_CODES.SWAP_TARGET_NOT_FOUND]:
    'Không tìm thấy món thay này (có thể vừa bị lưu trữ). Bạn chọn món khác nhé.',
  [ERROR_CODES.SWAP_SAME_DISH]: 'Món thay đang trùng với món cũ, bạn chọn món khác nhé.',
};

/** Câu tiếng Việt cho một mã lỗi; mã lạ thì trả câu chung. */
export function errorMessage(code: string, context: ErrorMessageContext = {}): string {
  return MESSAGE_BUILDERS[code]?.(context) ?? MESSAGES[code] ?? GENERIC_MESSAGE;
}
