import { describe, expect, test } from 'vitest';
import {
  decideAdminAccess,
  decideCallbackOutcome,
  decideUserAccess,
  isIdentitySettled,
  roleStatusFrom,
  type RoleStatus,
} from './access';

const EVERY_ROLE_STATUS: RoleStatus[] = ['loading', 'user', 'admin', 'unavailable'];

describe('decideUserAccess (trang cần đăng nhập)', () => {
  test('waits while the session is still loading', () => {
    expect(decideUserAccess('loading')).toBe('wait');
  });

  test('asks a signed-out visitor to log in', () => {
    expect(decideUserAccess('signed-out')).toBe('ask-login');
  });

  test('lets a signed-in user in', () => {
    expect(decideUserAccess('signed-in')).toBe('allow');
  });
});

describe('decideAdminAccess (/admin/*)', () => {
  test.each(EVERY_ROLE_STATUS)(
    'asks a signed-out visitor to log in whatever role is cached (%s)',
    (role) => {
      expect(decideAdminAccess('signed-out', role)).toBe('ask-login');
    },
  );

  test.each(EVERY_ROLE_STATUS)(
    'waits while the session is still loading whatever role is cached (%s)',
    (role) => {
      expect(decideAdminAccess('loading', role)).toBe('wait');
    },
  );

  test('waits while the role of a signed-in user is still loading', () => {
    expect(decideAdminAccess('signed-in', 'loading')).toBe('wait');
  });

  test('pushes a normal user back to the home page', () => {
    expect(decideAdminAccess('signed-in', 'user')).toBe('to-home');
  });

  test('pushes the user back to the home page when the role could not be read', () => {
    expect(decideAdminAccess('signed-in', 'unavailable')).toBe('to-home');
  });

  test('lets a signed-in admin in', () => {
    expect(decideAdminAccess('signed-in', 'admin')).toBe('allow');
  });
});

describe('decideCallbackOutcome (/auth/callback)', () => {
  test('reports the auth error as soon as the URL carries one, whatever the session says', () => {
    expect(decideCallbackOutcome('loading', 'domain-not-allowed', true)).toBe('failed');
    expect(decideCallbackOutcome('signed-out', 'login-failed', false)).toBe('failed');
  });

  test('waits while Supabase is still exchanging the code for a session', () => {
    expect(decideCallbackOutcome('loading', null, true)).toBe('wait');
  });

  test('also waits for the session before deciding when the URL has no code', () => {
    expect(decideCallbackOutcome('loading', null, false)).toBe('wait');
  });

  test('continues to the page the user wanted once signed in', () => {
    expect(decideCallbackOutcome('signed-in', null, true)).toBe('continue');
  });

  test('does not act on a saved intent when a signed-in user opens the callback page directly', () => {
    expect(decideCallbackOutcome('signed-in', null, false)).toBe('to-home');
  });

  test('reports a failure when a code was present but no session came out of it', () => {
    expect(decideCallbackOutcome('signed-out', null, true)).toBe('failed');
  });

  test('just goes home when someone opens the callback page directly', () => {
    expect(decideCallbackOutcome('signed-out', null, false)).toBe('to-home');
  });
});

describe('isIdentitySettled (màn chờ lúc mở app)', () => {
  test.each(EVERY_ROLE_STATUS)(
    'keeps waiting while the session is still loading, even past the time limit (%s)',
    (role) => {
      expect(isIdentitySettled('loading', role, false)).toBe(false);
      expect(isIdentitySettled('loading', role, true)).toBe(false);
    },
  );

  test('does not wait for a profile when nobody is signed in', () => {
    expect(isIdentitySettled('signed-out', 'loading', false)).toBe(true);
  });

  test('waits for the profile of a signed-in user, so names do not jump in later', () => {
    expect(isIdentitySettled('signed-in', 'loading', false)).toBe(false);
  });

  test.each<RoleStatus>(['user', 'admin', 'unavailable'])(
    'is settled once the profile has loaded or failed (%s)',
    (role) => {
      expect(isIdentitySettled('signed-in', role, false)).toBe(true);
    },
  );

  test('stops waiting for a slow profile after the time limit', () => {
    expect(isIdentitySettled('signed-in', 'loading', true)).toBe(true);
  });
});

describe('roleStatusFrom (trạng thái đọc profile → role)', () => {
  test('is loading before any profile has arrived', () => {
    expect(roleStatusFrom({ data: undefined, isError: false })).toBe('loading');
  });

  test('uses the role of the loaded profile', () => {
    expect(roleStatusFrom({ data: { role: 'admin' }, isError: false })).toBe('admin');
    expect(roleStatusFrom({ data: { role: 'user' }, isError: false })).toBe('user');
  });

  test('keeps the last known role when a background refetch fails', () => {
    expect(roleStatusFrom({ data: { role: 'admin' }, isError: true })).toBe('admin');
  });

  test('is unavailable when the first load fails', () => {
    expect(roleStatusFrom({ data: undefined, isError: true })).toBe('unavailable');
  });
});
