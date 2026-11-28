import type { ApiErrorDetails } from '@shared/api';

// Gọi API của Worker (`/api/*`, PLAN mục 10). Khuôn trả về: `{ data }` hoặc `{ error: { code } }`.

/** Lỗi từ API Worker, mang mã lỗi dùng chung (src/shared/errors.ts) và thông tin thêm nếu có. */
export class ApiError extends Error {
  readonly code: string;
  readonly details: ApiErrorDetails;

  constructor(code: string, details: ApiErrorDetails = {}) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
  }
}

const FALLBACK_CODE = 'INTERNAL_ERROR';
const SUCCESS_MIN = 200;
const SUCCESS_MAX = 299;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function errorCodeOf(body: unknown): string | null {
  if (!isRecord(body) || !isRecord(body.error)) return null;
  return typeof body.error.code === 'string' ? body.error.code : null;
}

// Chỉ nhận đúng các trường đã biết, đúng kiểu; còn lại bỏ qua.
function errorDetailsOf(body: unknown): ApiErrorDetails {
  if (!isRecord(body) || !isRecord(body.error) || !isRecord(body.error.details)) return {};
  const { menuItemId } = body.error.details;
  return Number.isSafeInteger(menuItemId) ? { menuItemId: menuItemId as number } : {};
}

/** Đọc response đã parse: trả `data` khi thành công, ném ApiError (kèm mã) khi lỗi. */
export function readApiResult<T>(status: number, body: unknown): T {
  const isSuccess = status >= SUCCESS_MIN && status <= SUCCESS_MAX;
  if (isSuccess && isRecord(body) && 'data' in body) return body.data as T;
  throw new ApiError(errorCodeOf(body) ?? FALLBACK_CODE, errorDetailsOf(body));
}

/**
 * POST tới Worker kèm access token của phiên đăng nhập (và body JSON nếu có).
 * Không gọi được tới server (mất mạng) thì ném ApiError('NETWORK_ERROR').
 */
export async function postApi<T>(
  path: string,
  accessToken: string | undefined,
  body?: unknown,
): Promise<T> {
  if (!accessToken) throw new ApiError('UNAUTHORIZED');

  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }
  const responseBody: unknown = await response.json().catch(() => null);
  return readApiResult<T>(response.status, responseBody);
}
