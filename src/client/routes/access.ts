// Logic thuần của route guard, tách khỏi React để test được.
// Đây chỉ là điều hướng cho tiện dùng: quyền thật do RLS và middleware của Worker kiểm tra.

import type { AuthErrorKind } from '@client/lib/auth-error';

export type SessionStatus = 'loading' | 'signed-in' | 'signed-out';

/** `unavailable`: không đọc được profile (lỗi mạng...). Coi như không phải admin. */
export type RoleStatus = 'loading' | 'user' | 'admin' | 'unavailable';

/** `ask-login`: về trang chủ và mở modal đăng nhập, kèm đường dẫn muốn quay lại (PLAN mục 9). */
export type AccessDecision = 'wait' | 'allow' | 'ask-login' | 'to-home';

export type CallbackOutcome = 'wait' | 'continue' | 'failed' | 'to-home';

/** Phần của kết quả truy vấn profile mà guard cần. */
export interface ProfileQueryState {
  data: { role: 'user' | 'admin' } | undefined;
  isError: boolean;
}

export function decideUserAccess(session: SessionStatus): AccessDecision {
  if (session === 'loading') return 'wait';
  return session === 'signed-in' ? 'allow' : 'ask-login';
}

export function decideAdminAccess(session: SessionStatus, role: RoleStatus): AccessDecision {
  const userAccess = decideUserAccess(session);
  if (userAccess !== 'allow') return userAccess;
  if (role === 'loading') return 'wait';
  return role === 'admin' ? 'allow' : 'to-home';
}

/**
 * Trang /auth/callback: Supabase đưa người dùng về đây kèm `?code=` (thành công) hoặc tham số lỗi.
 * `hasAuthCode` = URL có `code`, tức là vừa đi qua Google chứ không phải ai đó mở thẳng trang này.
 */
export function decideCallbackOutcome(
  session: SessionStatus,
  authError: AuthErrorKind | null,
  hasAuthCode: boolean,
): CallbackOutcome {
  if (authError) return 'failed';
  if (session === 'loading') return 'wait';
  // Không có `code`: ai đó mở thẳng trang này, không dùng tới ý định đã lưu.
  if (!hasAuthCode) return 'to-home';
  return session === 'signed-in' ? 'continue' : 'failed';
}

/**
 * Màn chờ lúc mở app giữ tới khi biết ai đang dùng: phiên đăng nhập, và nếu đã đăng nhập thì cả
 * hồ sơ (họ tên, quyền). Nhờ vậy trang không vẽ "Cả nhà ơi", email, thiếu nút admin... rồi mới
 * nhảy sang dữ liệu thật. Hồ sơ lỗi (`unavailable`) hoặc đợi quá lâu thì thôi không đợi nữa.
 */
export function isIdentitySettled(
  session: SessionStatus,
  role: RoleStatus,
  hasWaitedTooLongForRole: boolean,
): boolean {
  if (session === 'loading') return false;
  if (session === 'signed-out') return true;
  return role !== 'loading' || hasWaitedTooLongForRole;
}

// Ưu tiên dữ liệu đã có: lần tải lại ngầm bị lỗi không được đẩy admin ra khỏi trang.
export function roleStatusFrom(profile: ProfileQueryState): RoleStatus {
  if (profile.data) return profile.data.role;
  return profile.isError ? 'unavailable' : 'loading';
}
