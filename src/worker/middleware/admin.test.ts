import { Hono } from 'hono';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { handleError } from '../lib/errors';
import { createFakeDb, type FakeDbOptions } from '../test/fake-db';
import type { AppEnv } from '../types';
import { requireAdmin } from './admin';

const BARO_ID = '00000000-0000-0000-0000-000000000001';
const LAN_ID = '00000000-0000-0000-0000-000000000002';

// Giả lập middleware auth đã chạy trước: gắn sẵn userId vào context (null = auth chưa chạy).
function buildApp(userId: string | null, options: FakeDbOptions = {}) {
  const fake = createFakeDb(options);
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      if (userId) {
        c.set('userId', userId);
        c.set('email', 'someone@ticketbox.vn');
      }
      await next();
    })
    .use('*', requireAdmin(fake.getDb))
    .get('/admin-only', (c) => c.json({ ok: true }))
    .onError(handleError);
  return { app, ...fake };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('requireAdmin', () => {
  test('lets a user whose profile role is admin through', async () => {
    // Arrange
    const { app, selectRole } = buildApp(BARO_ID, { roles: { [BARO_ID]: 'admin' } });

    // Act
    const res = await app.request('/admin-only');

    // Assert
    expect(res.status).toBe(200);
    expect(selectRole).toHaveBeenCalledWith({
      columns: 'role',
      filterColumn: 'id',
      filterValue: BARO_ID,
    });
  });

  test('answers 403 FORBIDDEN for a normal user', async () => {
    // Arrange
    const { app } = buildApp(LAN_ID, { roles: { [LAN_ID]: 'user' } });

    // Act
    const res = await app.request('/admin-only');

    // Assert
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: { code: 'FORBIDDEN' } });
  });

  test('answers 403 FORBIDDEN when the user has no profile row', async () => {
    // Arrange
    const { app } = buildApp(LAN_ID, { roles: {} });

    // Act
    const res = await app.request('/admin-only');

    // Assert
    expect(res.status).toBe(403);
  });

  test('answers 401 without reading the database when no user was authenticated first', async () => {
    // Arrange
    const { app, selectRole } = buildApp(null, { roles: { [BARO_ID]: 'admin' } });

    // Act
    const res = await app.request('/admin-only');

    // Assert
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
    expect(selectRole).not.toHaveBeenCalled();
  });

  test('answers 500 when the profile cannot be read, instead of guessing the role', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = buildApp(BARO_ID, { profileFailure: { message: 'connection reset' } });

    // Act
    const res = await app.request('/admin-only');

    // Assert
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
  });
});
