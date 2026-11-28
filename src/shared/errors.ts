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
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// Mã lỗi mà các hàm trong database "raise exception" (migration 007, 008). Worker trả nguyên cho
// FE; khi admin ghi thẳng vào bảng thì supabase-js trả về trong `message` của lỗi.
const RPC_ERROR_CODES: ReadonlySet<string> = new Set<ErrorCode>([
  ERROR_CODES.MENU_NOT_FOUND,
  ERROR_CODES.MENU_NOT_DRAFT,
  ERROR_CODES.MENU_PAST_CUTOFF,
  ERROR_CODES.MENU_EMPTY,
  ERROR_CODES.MENU_NOT_OPEN,
  ERROR_CODES.MENU_SHOP_CLOSED,
  ERROR_CODES.MENU_READ_ONLY,
]);

/** Mã lỗi nghiệp vụ từ thông báo lỗi của RPC; null nếu là lỗi khác (lỗi hệ thống). */
export function errorCodeFromRpcMessage(message: string): ErrorCode | null {
  return RPC_ERROR_CODES.has(message) ? (message as ErrorCode) : null;
}

const GENERIC_MESSAGE = 'Có lỗi xảy ra, bạn thử lại sau ít phút nhé.';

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
};

/** Câu tiếng Việt cho một mã lỗi; mã lạ thì trả câu chung. */
export function errorMessage(code: string): string {
  return MESSAGES[code] ?? GENERIC_MESSAGE;
}
