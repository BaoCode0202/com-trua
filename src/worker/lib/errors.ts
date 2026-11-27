import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiFailure } from '@shared/api';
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

export const handleNotFound: NotFoundHandler = (c) => {
  const body: ApiFailure = { error: { code: ERROR_CODES.NOT_FOUND } };
  return c.json(body, 404);
};

export const handleError: ErrorHandler = (err, c) => {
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
