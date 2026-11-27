import { createMiddleware } from 'hono/factory';
import type { ApiFailure } from '@shared/api';
import { isAllowedEmail } from '@shared/email';
import { ERROR_CODES } from '@shared/errors';
import { adminDb, type GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

// Mã lỗi của Supabase Auth cho biết chính TOKEN không dùng được (sai, hết hạn, user đã bị xoá/khoá).
// Mọi lỗi khác (sai API key của Worker, 429, 5xx, lỗi mạng) là sự cố hạ tầng, không phải lỗi người dùng.
const REJECTED_TOKEN_CODES: ReadonlySet<string> = new Set([
  'bad_jwt',
  'no_authorization',
  'session_expired',
  'session_not_found',
  'user_banned',
  'user_not_found',
]);

interface VerifiedUser {
  id: string;
  email?: string;
  email_confirmed_at?: string;
}

function extractBearerToken(header: string | undefined): string | null {
  return header?.match(BEARER_PATTERN)?.[1] ?? null;
}

function isRejectedToken(code: string | undefined): boolean {
  return code !== undefined && REJECTED_TOKEN_CODES.has(code);
}

// Lớp chặn thứ hai sau trigger handle_new_user: email phải đã xác nhận và đúng domain công ty.
function allowedEmailOf(user: VerifiedUser | null): string | null {
  if (!user?.email || !user.email_confirmed_at) return null;
  return isAllowedEmail(user.email) ? user.email : null;
}

/**
 * Bắt buộc đăng nhập: verify access token với Supabase rồi gắn userId, email vào context.
 * Không bao giờ lấy user_id từ body (CLAUDE.md, quy tắc 3).
 */
export function requireAuth(getDb: GetAdminDb = adminDb) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const unauthorized: ApiFailure = { error: { code: ERROR_CODES.UNAUTHORIZED } };

    const token = extractBearerToken(c.req.header('Authorization'));
    if (!token) return c.json(unauthorized, 401);

    const { data, error } = await getDb(c.env).auth.getUser(token);
    if (error) {
      if (isRejectedToken(error.code)) return c.json(unauthorized, 401);
      throw new Error(
        `Không verify được token với Supabase (status ${error.status ?? 'không rõ'}): ${error.message}`,
      );
    }

    const email = allowedEmailOf(data.user);
    if (!data.user || !email) return c.json(unauthorized, 401);

    c.set('userId', data.user.id);
    c.set('email', email);
    await next();
  });
}
