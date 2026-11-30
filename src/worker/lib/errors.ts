import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiErrorDetails, ApiFailure } from '@shared/api';
import { ERROR_CODES, type ErrorCode } from '@shared/errors';

const SERVER_ERROR_MIN_STATUS = 500;

const CODE_BY_STATUS: Readonly<Record<number, ErrorCode>> = {
  401: ERROR_CODES.UNAUTHORIZED,
  403: ERROR_CODES.FORBIDDEN,
  404: ERROR_CODES.NOT_FOUND,
};

function codeForStatus(status: number): ErrorCode {
  if (status >= SERVER_ERROR_MIN_STATUS) return ERROR_CODES.INTERNAL_ERROR;
  return CODE_BY_STATUS[status] ?? ERROR_CODES.BAD_REQUEST;
}

/**
 * Lỗi nghiệp vụ có mã (VD MENU_EMPTY từ hàm trong database): trả về client nguyên mã để FE hiện
 * câu tiếng Việt tương ứng. Không phải lỗi hệ thống nên không ghi log lỗi.
 */
export class BusinessError extends Error {
  readonly code: ErrorCode;
  /** Thông tin thêm gửi kèm cho client, VD món vừa hết suất. */
  readonly details: ApiErrorDetails | undefined;

  constructor(code: ErrorCode, details?: ApiErrorDetails) {
    super(code);
    this.name = 'BusinessError';
    this.code = code;
    this.details = details;
  }
}

// Không tìm thấy thứ được yêu cầu thì 404; còn lại là trạng thái không cho phép làm (409 Conflict).
const NOT_FOUND_CODES: ReadonlySet<ErrorCode> = new Set([
  ERROR_CODES.MENU_NOT_FOUND,
  ERROR_CODES.ORDER_NOT_FOUND,
  ERROR_CODES.REFUND_NOT_FOUND,
  ERROR_CODES.SUSPECT_NOT_FOUND,
  ERROR_CODES.ORDER_ITEM_NOT_FOUND,
  ERROR_CODES.SWAP_TARGET_NOT_FOUND,
]);
const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;

function statusForBusinessError(code: ErrorCode) {
  return NOT_FOUND_CODES.has(code) ? NOT_FOUND_STATUS : CONFLICT_STATUS;
}

export const handleNotFound: NotFoundHandler = (c) => {
  const body: ApiFailure = { error: { code: ERROR_CODES.NOT_FOUND } };
  return c.json(body, 404);
};

export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof BusinessError) {
    const body: ApiFailure = {
      error: err.details ? { code: err.code, details: err.details } : { code: err.code },
    };
    return c.json(body, statusForBusinessError(err.code));
  }

  // HTTPException là lỗi có chủ đích (400, 401...): giữ nguyên status, bọc theo khuôn { error: { code } }.
  if (err instanceof HTTPException) {
    if (err.status >= SERVER_ERROR_MIN_STATUS) console.error(err);
    const body: ApiFailure = { error: { code: codeForStatus(err.status) } };
    return c.json(body, err.status);
  }

  // Lỗi chưa lường trước: ghi log ở Worker, không lộ chi tiết ra client.
  console.error(err);
  const body: ApiFailure = { error: { code: ERROR_CODES.INTERNAL_ERROR } };
  return c.json(body, 500);
};
