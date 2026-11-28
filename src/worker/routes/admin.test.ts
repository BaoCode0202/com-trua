import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../app';
import { createFakeDb, type FakeDbOptions, type FakeResult } from '../test/fake-db';

const BARO = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'baro@ticketbox.vn',
  email_confirmed_at: '2026-11-27T02:00:00Z',
};
const LAN = {
  id: '00000000-0000-0000-0000-000000000002',
  email: 'lan@ticketbox.vn',
  email_confirmed_at: '2026-11-27T02:00:00Z',
};
const WEBHOOK = 'https://discord.example/api/webhooks/123/abc';
const APP_URL = 'https://com-trua.comnhaminh.workers.dev';

const MENU_ROW = {
  id: 5,
  menu_date: '2026-11-30',
  status: 'published',
  closes_at: '2026-11-30T03:00:00+00:00',
  published_at: '2026-11-29T09:00:00+00:00',
  closed_at: null,
  delivered_at: null,
  created_at: '2026-11-29T08:00:00+00:00',
};

const ok = (data: unknown): FakeResult => ({ data, error: null });
const fail = (message: string): FakeResult => ({ data: null, error: { message, code: 'P0001' } });

function buildApp(options: FakeDbOptions = {}) {
  const fake = createFakeDb({
    users: { 'baro-token': BARO, 'lan-token': LAN },
    roles: { [BARO.id]: 'admin', [LAN.id]: 'user' },
    ...options,
  });
  return { app: createApp(fake.getDb), ...fake };
}

// Gom các việc chạy nền (waitUntil) để test chờ được tin Discord gửi xong.
function createExecutionContext() {
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
    passThroughOnException: () => {},
    props: {},
  } as unknown as ExecutionContext;
  return { ctx, settle: () => Promise.all(pending) };
}

function post(
  app: ReturnType<typeof buildApp>['app'],
  path: string,
  token: string,
  env: Partial<Env> = {},
) {
  const { ctx, settle } = createExecutionContext();
  const request = app.request(
    path,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
    { APP_URL, ...env } as Env,
    ctx,
  );
  return { request, settle };
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/admin/menus/:id/publish', () => {
  test('publishes through the database function and returns the menu', async () => {
    // Arrange
    const { app, rpc } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token');
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      data: {
        id: 5,
        menuDate: '2026-11-30',
        status: 'published',
        closesAt: '2026-11-30T03:00:00+00:00',
        publishedAt: '2026-11-29T09:00:00+00:00',
      },
    });
    expect(rpc).toHaveBeenCalledWith('publish_menu', { p_menu_id: 5 });
  });

  test('announces the menu on Discord with the template and mentions disabled', async () => {
    // Arrange
    const { app, menuItemQueries } = buildApp({
      rpc: () => ok(MENU_ROW),
      menuItems: [
        { price: 40000, dishes: { name: 'Thịt rang cháy cạnh' } },
        { price: 45000, dishes: { name: 'Cá kho riềng' } },
      ],
    });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    await request;
    await settle();

    // Assert
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(WEBHOOK);
    const body = JSON.parse(String(init.body)) as { content: string; allowed_mentions: unknown };
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.content).toContain('Mâm cơm thứ Hai 30/11 đã mở!');
    expect(body.content).toContain('• Cá kho riềng — 45.000đ');
    expect(body.content).toContain(`👉 Đặt tại: ${APP_URL}`);
    // Chỉ liệt kê món đang bán của đúng menu vừa publish.
    expect(menuItemQueries).toEqual([{ menu_id: 5, is_available: true }]);
  });

  test('still succeeds without a Discord webhook configured, and does not call Discord', async () => {
    // Arrange
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { app } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token');
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('answers without waiting for Discord, even when Discord never responds', async () => {
    // Arrange
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    const { app } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const { request } = post(app, '/api/admin/menus/5/publish', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    const res = await request;

    // Assert
    expect(res.status).toBe(200);
  });

  test('still succeeds when the dishes of the menu cannot be read for the announcement', async () => {
    // Arrange
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { app } = buildApp({
      rpc: () => ok(MENU_ROW),
      menuItemsFailure: { message: 'connection reset' },
    });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  test('answers MENU_SHOP_CLOSED with 409 when the shop is not taking orders', async () => {
    // Arrange
    const { app } = buildApp({ rpc: () => fail('MENU_SHOP_CLOSED') });

    // Act
    const res = await post(app, '/api/admin/menus/5/publish', 'baro-token').request;

    // Assert
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: 'MENU_SHOP_CLOSED' } });
  });

  test('still succeeds when Discord is down', async () => {
    // Arrange
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error('discord unreachable'));
    const { app } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
  });

  test.each([
    ['MENU_EMPTY', 409],
    ['MENU_NOT_DRAFT', 409],
    ['MENU_PAST_CUTOFF', 409],
    ['MENU_NOT_FOUND', 404],
  ])('answers the business error %s with status %i and does not announce', async (code, status) => {
    // Arrange
    const { app } = buildApp({ rpc: () => fail(code) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/publish', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('answers 500 for an unexpected database failure', async () => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = buildApp({ rpc: () => fail('connection reset') });

    // Act
    const res = await post(app, '/api/admin/menus/5/publish', 'baro-token').request;

    // Assert
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
  });

  test.each(['abc', '0', '-1', '1.5', '99999999999999999999'])(
    'rejects the menu id %j without calling the database',
    async (id) => {
      // Arrange
      const { app, rpc } = buildApp({ rpc: () => ok(MENU_ROW) });

      // Act
      const res = await post(app, `/api/admin/menus/${id}/publish`, 'baro-token').request;

      // Assert
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: { code: 'BAD_REQUEST' } });
      expect(rpc).not.toHaveBeenCalled();
    },
  );

  test('is refused to a normal user', async () => {
    // Arrange
    const { app, rpc } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const res = await post(app, '/api/admin/menus/5/publish', 'lan-token').request;

    // Assert
    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/menus/:id/close', () => {
  test('closes early through the database function, without a Discord message', async () => {
    // Arrange
    const closed = { ...MENU_ROW, closes_at: '2026-11-30T02:10:00+00:00' };
    const { app, rpc } = buildApp({ rpc: () => ok(closed) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/close', 'baro-token', {
      DISCORD_WEBHOOK_PUBLIC: WEBHOOK,
    });
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(((await res.json()) as { data: { closesAt: string } }).data.closesAt).toBe(
      '2026-11-30T02:10:00+00:00',
    );
    expect(rpc).toHaveBeenCalledWith('close_menu_early', { p_menu_id: 5 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('answers MENU_NOT_OPEN with 409', async () => {
    // Arrange
    const { app } = buildApp({ rpc: () => fail('MENU_NOT_OPEN') });

    // Act
    const res = await post(app, '/api/admin/menus/5/close', 'baro-token').request;

    // Assert
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: 'MENU_NOT_OPEN' } });
  });
});
