import type { ErrorCode } from './errors';

// Khuôn response chung của API (PLAN mục 10): `{ data }` hoặc `{ error: { code } }`.
export interface ApiSuccess<T> {
  data: T;
}

export interface ApiFailure {
  error: {
    code: ErrorCode;
    message?: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
