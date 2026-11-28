// Gọi API của Worker (`/api/*`, PLAN mục 10). Khuôn trả về: `{ data }` hoặc `{ error: { code } }`.

/** Lỗi từ API Worker, mang mã lỗi dùng chung (src/shared/errors.ts). */
export class ApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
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

/** Đọc response đã parse: trả `data` khi thành công, ném ApiError (kèm mã) khi lỗi. */
export function readApiResult<T>(status: number, body: unknown): T {
  const isSuccess = status >= SUCCESS_MIN && status <= SUCCESS_MAX;
  if (isSuccess && isRecord(body) && 'data' in body) return body.data as T;
  throw new ApiError(errorCodeOf(body) ?? FALLBACK_CODE);
}

/**
 * POST tới Worker kèm access token của phiên đăng nhập.
 * Không gọi được tới server (mất mạng) thì ném ApiError('NETWORK_ERROR').
 */
export async function postApi<T>(path: string, accessToken: string | undefined): Promise<T> {
  if (!accessToken) throw new ApiError('UNAUTHORIZED');

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    throw new ApiError('NETWORK_ERROR');
  }
  const body: unknown = await response.json().catch(() => null);
  return readApiResult<T>(response.status, body);
}
