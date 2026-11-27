// Đọc lỗi mà Supabase gắn vào URL sau khi đăng nhập Google không thành công.

const AUTH_ERROR_KINDS = ['domain-not-allowed', 'login-failed'] as const;

export type AuthErrorKind = (typeof AUTH_ERROR_KINDS)[number];

const ERROR_PARAMS = ['error', 'error_code', 'error_description'] as const;

// Trigger handle_new_user từ chối email ngoài @ticketbox.vn; Supabase báo về đúng mô tả này.
// Chỉ dựa vào mô tả: mã `unexpected_failure` còn dùng cho nhiều sự cố khác của máy chủ.
const DOMAIN_REJECTED_DESCRIPTION = /database error saving new user/i;

// Lời theo mockup DangNhap (trạng thái "Sai tài khoản"). Supabase không cho biết email vừa dùng,
// nên không nêu được địa chỉ cụ thể như trong mockup.
const MESSAGES: Readonly<Record<AuthErrorKind, string>> = {
  'domain-not-allowed':
    'Tài khoản vừa dùng không phải mail công ty rồi. Thử lại bằng tài khoản @ticketbox.vn nhé.',
  'login-failed': 'Đăng nhập chưa được. Bạn nhớ dùng tài khoản @ticketbox.vn rồi thử lại nhé.',
};

function collectParams(search: string, hash: string): URLSearchParams {
  const merged = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(hash.replace(/^#/, ''))) {
    if (!merged.has(key)) merged.set(key, value);
  }
  return merged;
}

export function isAuthErrorKind(value: unknown): value is AuthErrorKind {
  return AUTH_ERROR_KINDS.some((kind) => kind === value);
}

export function hasAuthErrorParams(search: string, hash: string): boolean {
  const params = collectParams(search, hash);
  return ERROR_PARAMS.some((name) => params.has(name));
}

/** `search` và `hash` lấy từ location hiện tại. Trả về null khi URL không mang lỗi đăng nhập. */
export function readAuthError(search: string, hash: string): AuthErrorKind | null {
  if (!hasAuthErrorParams(search, hash)) return null;

  const description = collectParams(search, hash).get('error_description') ?? '';
  return DOMAIN_REJECTED_DESCRIPTION.test(description) ? 'domain-not-allowed' : 'login-failed';
}

export function authErrorMessage(kind: AuthErrorKind): string {
  return MESSAGES[kind];
}
