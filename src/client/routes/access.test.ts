import { describe, expect, test } from 'vitest';
import {
  decideAdminAccess,
  decideLoginAccess,
  decideUserAccess,
  roleStatusFrom,
  type RoleStatus,
} from './access';

const EVERY_ROLE_STATUS: RoleStatus[] = ['loading', 'user', 'admin', 'unavailable'];

describe('decideUserAccess (trang cần đăng nhập)', () => {
  test('waits while the session is still loading', () => {
    expect(decideUserAccess('loading')).toBe('wait');
  });

  test('sends a signed-out visitor to the login page', () => {
    expect(decideUserAccess('signed-out')).toBe('to-login');
  });

  test('lets a signed-in user in', () => {
    expect(decideUserAccess('signed-in')).toBe('allow');
  });
});

describe('decideAdminAccess (/admin/*)', () => {
  test.each(EVERY_ROLE_STATUS)(
    'sends a signed-out visitor to the login page whatever role is cached (%s)',
    (role) => {
      expect(decideAdminAccess('signed-out', role)).toBe('to-login');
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

describe('decideLoginAccess (/login)', () => {
  test('waits while the session is still loading', () => {
    expect(decideLoginAccess('loading')).toBe('wait');
  });

  test('shows the login page to a signed-out visitor', () => {
    expect(decideLoginAccess('signed-out')).toBe('allow');
  });

  test('sends an already signed-in user to the home page', () => {
    expect(decideLoginAccess('signed-in')).toBe('to-home');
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
