// Đọc lỗi mà Supabase gắn vào URL sau khi đăng nhập Google không thành công.

export type AuthErrorKind = 'domain-not-allowed' | 'login-failed';

const ERROR_PARAMS = ['error', 'error_code', 'error_description'] as const;

// Trigger handle_new_user từ chối email ngoài @ticketbox.vn; Supabase báo về đúng mô tả này.
// Chỉ dựa vào mô tả: mã `unexpected_failure` còn dùng cho nhiều sự cố khác của máy chủ.
const DOMAIN_REJECTED_DESCRIPTION = /database error saving new user/i;

const MESSAGES: Readonly<Record<AuthErrorKind, string>> = {
  'domain-not-allowed': 'Chỉ dùng được tài khoản @ticketbox.vn nhé',
  'login-failed': 'Đăng nhập chưa được. Bạn nhớ dùng tài khoản @ticketbox.vn rồi thử lại nhé.',
};

function collectParams(search: string, hash: string): URLSearchParams {
  const merged = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(hash.replace(/^#/, ''))) {
    if (!merged.has(key)) merged.set(key, value);
  }
  return merged;
}

export function hasAuthErrorParams(search: string, hash: string): boolean {
  const params = collectParams(search, hash);
  return ERROR_PARAMS.some((name) => params.has(name));
}

export function readAuthError(url: URL): AuthErrorKind | null {
  if (!hasAuthErrorParams(url.search, url.hash)) return null;

  const description = collectParams(url.search, url.hash).get('error_description') ?? '';
  return DOMAIN_REJECTED_DESCRIPTION.test(description) ? 'domain-not-allowed' : 'login-failed';
}

export function authErrorMessage(kind: AuthErrorKind): string {
  return MESSAGES[kind];
}
