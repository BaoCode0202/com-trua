import { describe, expect, test } from 'vitest';
import { authErrorMessage, hasAuthErrorParams, isAuthErrorKind, readAuthError } from './auth-error';

const DOMAIN_DESCRIPTION = 'error_description=Database+error+saving+new+user';

describe('readAuthError', () => {
  test('returns null for a URL without auth error parameters', () => {
    expect(readAuthError('', '')).toBeNull();
    expect(readAuthError('?code=abc123', '')).toBeNull();
  });

  test('recognises the rejection raised by the @ticketbox.vn trigger (query string)', () => {
    // Supabase trả lỗi này khi trigger handle_new_user từ chối email ngoài domain.
    const search = `?error=server_error&error_code=unexpected_failure&${DOMAIN_DESCRIPTION}`;

    expect(readAuthError(search, '')).toBe('domain-not-allowed');
  });

  test('recognises the same rejection when Supabase puts it in the hash', () => {
    const hash = `#error=server_error&error_code=unexpected_failure&${DOMAIN_DESCRIPTION}`;

    expect(readAuthError('', hash)).toBe('domain-not-allowed');
  });

  test('recognises the rejection from the description alone', () => {
    expect(readAuthError(`?${DOMAIN_DESCRIPTION}`, '')).toBe('domain-not-allowed');
  });

  test('does not blame the email domain for an unrelated server failure', () => {
    const search =
      '?error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code';

    expect(readAuthError(search, '')).toBe('login-failed');
  });

  test('treats a failure code without any description as a generic login failure', () => {
    expect(readAuthError('?error_code=unexpected_failure', '')).toBe('login-failed');
  });

  test('treats a cancelled Google sign-in as a generic login failure', () => {
    const search = '?error=access_denied&error_description=User+denied+access';

    expect(readAuthError(search, '')).toBe('login-failed');
  });
});

describe('hasAuthErrorParams', () => {
  test('is true only when the URL carries auth error parameters', () => {
    expect(hasAuthErrorParams('?error=access_denied', '')).toBe(true);
    expect(hasAuthErrorParams('', '#error_description=x')).toBe(true);
    expect(hasAuthErrorParams('?error_code=unexpected_failure', '')).toBe(true);
    expect(hasAuthErrorParams('?code=abc', '#section')).toBe(false);
    expect(hasAuthErrorParams('?login=1&loginError=login-failed', '')).toBe(false);
  });
});

describe('isAuthErrorKind', () => {
  test('accepts only the known kinds', () => {
    expect(isAuthErrorKind('domain-not-allowed')).toBe(true);
    expect(isAuthErrorKind('login-failed')).toBe(true);
    expect(isAuthErrorKind('<script>')).toBe(false);
    expect(isAuthErrorKind(null)).toBe(false);
  });
});

describe('authErrorMessage', () => {
  test('tells the user the account is not a company one when the domain was rejected', () => {
    const message = authErrorMessage('domain-not-allowed');

    expect(message).toContain('không phải mail công ty');
    expect(message).toContain('@ticketbox.vn');
  });

  test('reminds about the company account and suggests a retry for other failures', () => {
    const message = authErrorMessage('login-failed');

    expect(message).toContain('@ticketbox.vn');
    expect(message).toContain('thử lại');
  });
});
