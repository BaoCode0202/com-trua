import type { ErrorCode } from './errors';

// Khuôn response chung của API (PLAN mục 10): `{ data }` hoặc `{ error: { code } }`.
export interface ApiSuccess<T> {
  data: T;
}

/** Thông tin thêm của một số lỗi, VD SOLD_OUT cho biết món nào vừa hết. */
export interface ApiErrorDetails {
  menuItemId?: number;
}

export interface ApiFailure {
  error: {
    code: ErrorCode;
    message?: string;
    details?: ApiErrorDetails;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
