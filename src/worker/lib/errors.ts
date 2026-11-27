import type { ErrorHandler, NotFoundHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ApiFailure } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';

export const handleNotFound: NotFoundHandler = (c) => {
  const body: ApiFailure = { error: { code: ERROR_CODES.NOT_FOUND } };
  return c.json(body, 404);
};

export const handleError: ErrorHandler = (err, c) => {
  // HTTPException là lỗi có chủ đích (401, 400...): giữ nguyên status, không coi là lỗi server.
  if (err instanceof HTTPException) {
    return err.getResponse();
  }

  // Lỗi chưa lường trước: ghi log ở Worker, không lộ chi tiết ra client.
  console.error(err);
  const body: ApiFailure = { error: { code: ERROR_CODES.INTERNAL_ERROR } };
  return c.json(body, 500);
};
