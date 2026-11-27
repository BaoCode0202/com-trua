import { describe, expect, test } from 'vitest';
import { authErrorMessage, hasAuthErrorParams, readAuthError } from './auth-error';

const APP = 'https://com-trua.comnhaminh.workers.dev';
const DOMAIN_DESCRIPTION = 'error_description=Database+error+saving+new+user';

describe('readAuthError', () => {
  test('returns null for a normal URL', () => {
    expect(readAuthError(new URL(`${APP}/login`))).toBeNull();
    expect(readAuthError(new URL(`${APP}/?code=abc123`))).toBeNull();
  });

  test('recognises the rejection raised by the @ticketbox.vn trigger (query string)', () => {
    // Supabase trả lỗi này khi trigger handle_new_user từ chối email ngoài domain.
    const url = new URL(
      `${APP}/login?error=server_error&error_code=unexpected_failure&${DOMAIN_DESCRIPTION}`,
    );

    expect(readAuthError(url)).toBe('domain-not-allowed');
  });

  test('recognises the same rejection when Supabase puts it in the hash', () => {
    const url = new URL(
      `${APP}/#error=server_error&error_code=unexpected_failure&${DOMAIN_DESCRIPTION}`,
    );

    expect(readAuthError(url)).toBe('domain-not-allowed');
  });

  test('recognises the rejection from the description alone', () => {
    const url = new URL(`${APP}/login?${DOMAIN_DESCRIPTION}`);

    expect(readAuthError(url)).toBe('domain-not-allowed');
  });

  test('does not blame the email domain for an unrelated server failure', () => {
    const url = new URL(
      `${APP}/login?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code`,
    );

    expect(readAuthError(url)).toBe('login-failed');
  });

  test('treats a failure code without any description as a generic login failure', () => {
    const url = new URL(`${APP}/login?error_code=unexpected_failure`);

    expect(readAuthError(url)).toBe('login-failed');
  });

  test('treats a cancelled Google sign-in as a generic login failure', () => {
    const url = new URL(`${APP}/login?error=access_denied&error_description=User+denied+access`);

    expect(readAuthError(url)).toBe('login-failed');
  });
});

describe('hasAuthErrorParams', () => {
  test('is true only when the URL carries auth error parameters', () => {
    expect(hasAuthErrorParams('?error=access_denied', '')).toBe(true);
    expect(hasAuthErrorParams('', '#error_description=x')).toBe(true);
    expect(hasAuthErrorParams('?error_code=unexpected_failure', '')).toBe(true);
    expect(hasAuthErrorParams('?code=abc', '#section')).toBe(false);
  });
});

describe('authErrorMessage', () => {
  test('tells the user to use a company account when the domain was rejected', () => {
    expect(authErrorMessage('domain-not-allowed')).toBe(
      'Chỉ dùng được tài khoản @ticketbox.vn nhé',
    );
  });

  test('reminds about the company account and suggests a retry for other failures', () => {
    const message = authErrorMessage('login-failed');

    expect(message).toContain('@ticketbox.vn');
    expect(message).toContain('thử lại');
  });
});
