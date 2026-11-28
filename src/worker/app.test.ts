import { describe, expect, test } from 'vitest';
import { createApp } from './app';
import { createFakeDb } from './test/fake-db';

const CONFIRMED_AT = '2026-11-27T02:00:00Z';
const BARO = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'baro@ticketbox.vn',
  email_confirmed_at: CONFIRMED_AT,
};
const LAN = {
  id: '00000000-0000-0000-0000-000000000002',
  email: 'lan@ticketbox.vn',
  email_confirmed_at: CONFIRMED_AT,
};

function buildApp() {
  const fake = createFakeDb({
    users: { 'baro-token': BARO, 'lan-token': LAN },
    roles: { [BARO.id]: 'admin', [LAN.id]: 'user' },
  });
  return { app: createApp(fake.getDb), ...fake };
}

const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

describe('public routes', () => {
  test('GET /api/health answers without a token and without touching Supabase', async () => {
    // Arrange
    const { app, getUser } = buildApp();

    // Act
    const res = await app.request('/api/health');

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { ok: true } });
    expect(getUser).not.toHaveBeenCalled();
  });

  test('webhook paths are not behind the login check (they verify HMAC instead)', async () => {
    // Arrange
    const { app, getUser } = buildApp();

    // Act: đường dẫn webhook không tồn tại nên kết quả đúng là 404, không phải 401.
    // (Webhook SePay thật được test riêng ở routes/webhooks.test.ts.)
    const res = await app.request('/api/webhooks/unknown', { method: 'POST' });

    // Assert
    expect(res.status).toBe(404);
    expect(getUser).not.toHaveBeenCalled();
  });
});

describe('routes that need a login', () => {
  test.each(['/api/orders', '/api/does-not-exist', '/api/admin/menus/1/publish'])(
    'rejects %s without a token',
    async (path) => {
      // Arrange
      const { app } = buildApp();

      // Act
      const res = await app.request(path, { method: 'POST' });

      // Assert
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
    },
  );

  test('a logged-in user reaches the router (404 for a route that does not exist yet)', async () => {
    // Arrange
    const { app } = buildApp();

    // Act
    const res = await app.request('/api/does-not-exist', bearer('lan-token'));

    // Assert
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: 'NOT_FOUND' } });
  });
});

describe('/api/admin/*', () => {
  test('rejects a normal user with 403 FORBIDDEN', async () => {
    // Arrange
    const { app } = buildApp();

    // Act
    const res = await app.request('/api/admin/menus/1/publish', {
      method: 'POST',
      ...bearer('lan-token'),
    });

    // Assert
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: { code: 'FORBIDDEN' } });
  });

  test('lets an admin through to the router (404 for an admin route that does not exist)', async () => {
    // Arrange
    const { app } = buildApp();

    // Act
    const res = await app.request('/api/admin/does-not-exist', {
      method: 'POST',
      ...bearer('baro-token'),
    });

    // Assert
    expect(res.status).toBe(404);
  });
});
