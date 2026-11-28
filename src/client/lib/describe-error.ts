import { ERROR_CODES, errorCodeFromRpcMessage, errorMessage } from '@shared/errors';
import { ApiError } from './api';

// Câu tiếng Việt cho mọi lỗi mà trang admin có thể gặp: lỗi API Worker (có mã) và lỗi Supabase khi
// admin ghi trực tiếp vào bảng (Postgres trả mã SQLSTATE và tên ràng buộc trong message;
// PostgREST trả mã PGRST...). Message của Postgres không chứa dữ liệu người dùng.

const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const CHECK_VIOLATION = '23514';
const INSUFFICIENT_PRIVILEGE = '42501';
/** `raise exception` trong hàm/trigger của database, message là mã lỗi nghiệp vụ. */
const RAISED_EXCEPTION = 'P0001';
const JWT_EXPIRED = 'PGRST301';
const NETWORK_FAILURE = /failed to fetch|networkerror|load failed|network request failed/i;

interface DatabaseError {
  code: string;
  message: string;
}

interface KnownDatabaseError {
  code: string;
  /** Tên ràng buộc trong message; không có thì chỉ so mã. */
  constraint?: string;
  /** Như `constraint` nhưng chỉ so phần đầu tên (VD mọi ràng buộc "settings_..."). */
  constraintPrefix?: string;
  text: string;
}

const KNOWN_DATABASE_ERRORS: readonly KnownDatabaseError[] = [
  {
    code: UNIQUE_VIOLATION,
    constraint: 'dishes_name_key',
    // Món đã lưu trữ vẫn giữ tên nên cũng trùng.
    text: 'Đã có món trùng tên này rồi (có thể là món đã lưu trữ).',
  },
  {
    code: UNIQUE_VIOLATION,
    constraint: 'daily_menus_menu_date_key',
    text: 'Ngày này đã có menu rồi, bạn tải lại trang nhé.',
  },
  {
    code: UNIQUE_VIOLATION,
    constraint: 'daily_menu_items_menu_id_dish_id_key',
    text: 'Món này đã có trong menu rồi.',
  },
  {
    code: FOREIGN_KEY_VIOLATION,
    constraint: 'order_items_menu_item_id_fkey',
    text: 'Món này đã có người đặt nên chỉ tắt được, không bỏ khỏi menu.',
  },
  {
    code: CHECK_VIOLATION,
    constraint: 'daily_menu_items_check',
    text: 'Số suất không được ít hơn số suất đã có người giữ.',
  },
  {
    // Giới hạn của trang Cài đặt cũng nằm ở database (migration 008); form đã chặn trước.
    code: CHECK_VIOLATION,
    constraintPrefix: 'settings_',
    text: 'Có giá trị nằm ngoài giới hạn cho phép, bạn xem lại các ô rồi lưu lại nhé.',
  },
  {
    // Tài khoản nhận hoàn trong hồ sơ (migration 011); form đã chặn trước.
    code: CHECK_VIOLATION,
    constraintPrefix: 'profiles_refund_',
    text: 'Tài khoản nhận hoàn chưa hợp lệ, bạn xem lại ngân hàng, số tài khoản và tên chủ tài khoản nhé.',
  },
  { code: INSUFFICIENT_PRIVILEGE, text: errorMessage(ERROR_CODES.FORBIDDEN) },
  { code: JWT_EXPIRED, text: errorMessage(ERROR_CODES.UNAUTHORIZED) },
];

function isDatabaseError(error: unknown): error is DatabaseError {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as Record<string, unknown>;
  return typeof candidate.code === 'string' && typeof candidate.message === 'string';
}

function describeDatabaseError({ code, message }: DatabaseError): string | null {
  if (code === RAISED_EXCEPTION) {
    const businessCode = errorCodeFromRpcMessage(message);
    return businessCode ? errorMessage(businessCode) : null;
  }
  const known = KNOWN_DATABASE_ERRORS.find(
    (entry) => entry.code === code && matchesConstraint(entry, message),
  );
  return known?.text ?? null;
}

// Tên ràng buộc nằm trong ngoặc kép trong message của Postgres.
function matchesConstraint(entry: KnownDatabaseError, message: string): boolean {
  if (entry.constraint !== undefined) return message.includes(`"${entry.constraint}"`);
  if (entry.constraintPrefix !== undefined) return message.includes(`"${entry.constraintPrefix}`);
  return true;
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return errorMessage(error.code);
  if (error instanceof Error && NETWORK_FAILURE.test(error.message)) {
    return errorMessage(ERROR_CODES.NETWORK_ERROR);
  }
  if (isDatabaseError(error)) {
    if (NETWORK_FAILURE.test(error.message)) return errorMessage(ERROR_CODES.NETWORK_ERROR);
    const described = describeDatabaseError(error);
    if (described) return described;
  }
  return errorMessage(ERROR_CODES.INTERNAL_ERROR);
}
