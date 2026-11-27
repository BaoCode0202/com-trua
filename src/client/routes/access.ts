// Logic thuần của route guard, tách khỏi React để test được.
// Đây chỉ là điều hướng cho tiện dùng: quyền thật do RLS và middleware của Worker kiểm tra.

export type SessionStatus = 'loading' | 'signed-in' | 'signed-out';

/** `unavailable`: không đọc được profile (lỗi mạng...). Coi như không phải admin. */
export type RoleStatus = 'loading' | 'user' | 'admin' | 'unavailable';

export type AccessDecision = 'wait' | 'allow' | 'to-login' | 'to-home';

/** Phần của kết quả truy vấn profile mà guard cần. */
export interface ProfileQueryState {
  data: { role: 'user' | 'admin' } | undefined;
  isError: boolean;
}

export function decideUserAccess(session: SessionStatus): AccessDecision {
  if (session === 'loading') return 'wait';
  return session === 'signed-in' ? 'allow' : 'to-login';
}

export function decideAdminAccess(session: SessionStatus, role: RoleStatus): AccessDecision {
  const userAccess = decideUserAccess(session);
  if (userAccess !== 'allow') return userAccess;
  if (role === 'loading') return 'wait';
  return role === 'admin' ? 'allow' : 'to-home';
}

export function decideLoginAccess(session: SessionStatus): AccessDecision {
  if (session === 'loading') return 'wait';
  return session === 'signed-in' ? 'to-home' : 'allow';
}

// Ưu tiên dữ liệu đã có: lần tải lại ngầm bị lỗi không được đẩy admin ra khỏi trang.
export function roleStatusFrom(profile: ProfileQueryState): RoleStatus {
  if (profile.data) return profile.data.role;
  return profile.isError ? 'unavailable' : 'loading';
}
