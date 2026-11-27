import { Hono } from 'hono';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { handleError } from '../lib/errors';
import { createFakeDb, type FakeDbOptions } from '../test/fake-db';
import type { AppEnv } from '../types';
import { requireAuth } from './auth';

const CONFIRMED_AT = '2026-11-27T02:00:00Z';
const LAN = {
  id: '00000000-0000-0000-0000-000000000002',
  email: 'lan@ticketbox.vn',
  email_confirmed_at: CONFIRMED_AT,
};
const WITH_TOKEN = { headers: { Authorization: 'Bearer good-token' } };

function buildApp(options: FakeDbOptions = {}) {
  const fake = createFakeDb(options);
  const app = new Hono<AppEnv>()
    .use('*', requireAuth(fake.getDb))
    .get('/whoami', (c) => c.json({ userId: c.get('userId'), email: c.get('email') }))
    .onError(handleError);
  return { app, ...fake };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('requireAuth: token không hợp lệ', () => {
  test('rejects a request without an Authorization header and never calls Supabase', async () => {
    // Arrange
    const { app, getUser } = buildApp({ users: { 'good-token': LAN } });

    // Act
    const res = await app.request('/whoami');

    // Assert
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
    expect(getUser).not.toHaveBeenCalled();
  });

  test.each(['Basic abc', 'Bearer', 'Bearer ', 'good-token'])(
    'rejects a malformed Authorization header: %j',
    async (header) => {
      // Arrange
      const { app, getUser } = buildApp({ users: { 'good-token': LAN } });

      // Act
      const res = await app.request('/whoami', { headers: { Authorization: header } });

      // Assert
      expect(res.status).toBe(401);
      expect(getUser).not.toHaveBeenCalled();
    },
  );

  test('rejects a token that Supabase reports as a bad JWT', async () => {
    // Arrange
    const { app } = buildApp({ users: { 'good-token': LAN } });

    // Act
    const res = await app.request('/whoami', { headers: { Authorization: 'Bearer forged' } });

    // Assert
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
  });

  test.each(['session_expired', 'session_not_found', 'user_not_found', 'user_banned'])(
    'rejects a token when Supabase answers with auth error code %s',
    async (code) => {
      // Arrange
      const { app } = buildApp({ authFailure: { status: 403, code, message: code } });

      // Act
      const res = await app.request('/whoami', WITH_TOKEN);

      // Assert
      expect(res.status).toBe(401);
    },
  );
});

describe('requireAuth: người dùng không được phép', () => {
  test('rejects a verified user that has no email', async () => {
    // Arrange
    const { app } = buildApp({ users: { 'good-token': { id: LAN.id } } });

    // Act
    const res = await app.request('/whoami', WITH_TOKEN);

    // Assert
    expect(res.status).toBe(401);
  });

  test('rejects a verified user whose email is outside the company domain', async () => {
    // Arrange
    const outsider = { ...LAN, email: 'lan@gmail.com' };
    const { app } = buildApp({ users: { 'good-token': outsider } });

    // Act
    const res = await app.request('/whoami', WITH_TOKEN);

    // Assert
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'UNAUTHORIZED' } });
  });

  test('rejects a user whose email address was never confirmed', async () => {
    // Arrange
    const unconfirmed = { id: LAN.id, email: LAN.email };
    const { app } = buildApp({ users: { 'good-token': unconfirmed } });

    // Act
    const res = await app.request('/whoami', WITH_TOKEN);

    // Assert
    expect(res.status).toBe(401);
  });
});

describe('requireAuth: người dùng hợp lệ', () => {
  test('passes the verified user id and email to the handler', async () => {
    // Arrange
    const { app, getUser } = buildApp({ users: { 'good-token': LAN } });

    // Act
    const res = await app.request('/whoami', WITH_TOKEN);

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: LAN.id, email: LAN.email });
    expect(getUser).toHaveBeenCalledWith('good-token');
  });
});

describe('requireAuth: sự cố phía Supabase không được báo thành 401', () => {
  test.each([
    ['the Worker secret key is wrong', { status: 401, message: 'Invalid API key' }],
    ['Supabase rate-limits the Worker', { status: 429, message: 'Too many requests' }],
    ['Supabase is down', { status: 503, message: 'upstream down' }],
    ['the network call fails', { status: 0, message: 'fetch failed' }],
    ['the error carries no status at all', { message: 'unknown' }],
  ])('answers 500 and logs when %s', async (_label, authFailure) => {
    // Arrange
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = buildApp({ authFailure });

    // Act
    const res = await app.request('/whoami', WITH_TOKEN);

    // Assert
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(logged).toHaveBeenCalled();
  });
});
