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
const ORDER_ID = '3f0b6c2e-8a1d-4c5e-9b7a-1d2e3f4a5b6c';
const PUBLIC_WEBHOOK = 'https://discord.example/api/webhooks/1/public';

const MENU_ROW = {
  id: 5,
  menu_date: '2026-11-30',
  status: 'published',
  closes_at: '2026-11-30T03:00:00+00:00',
  published_at: '2026-11-29T09:00:00+00:00',
  closed_at: null,
  delivered_at: '2026-11-30T05:00:00+00:00',
  created_at: '2026-11-29T08:00:00+00:00',
};
const ORDER_ROW = {
  id: ORDER_ID,
  code: 'CMA7K2Q9',
  status: 'cancelled',
  total: 124000,
  payment_expires_at: '2026-11-30T01:51:00+00:00',
};
const REFUND_ROW = { id: 7, status: 'done', done_at: '2026-11-30T06:00:00+00:00' };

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
  {
    body,
    token = 'baro-token',
    env = {},
  }: { body?: unknown; token?: string; env?: Partial<Env> } = {},
) {
  const { ctx, settle } = createExecutionContext();
  const request = app.request(
    path,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    { APP_URL: 'https://app.example', ...env } as Env,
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

describe('POST /api/admin/menus/:id/delivered', () => {
  test('marks the menu delivered and tells #com-trua', async () => {
    // Arrange
    const { app, rpc } = buildApp({ rpc: () => ok(MENU_ROW) });

    // Act
    const { request, settle } = post(app, '/api/admin/menus/5/delivered', {
      env: { DISCORD_WEBHOOK_PUBLIC: PUBLIC_WEBHOOK },
    });
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('mark_menu_delivered', { p_menu_id: 5 });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(PUBLIC_WEBHOOK);
    expect(JSON.parse(String(init.body)).content).toBe(
      '🛶 Cơm về tới văn phòng rồi! Ra lấy kẻo nguội nha cả nhà.',
    );
  });

  test('still answers 200 when Discord is down', async () => {
    const { app } = buildApp({ rpc: () => ok(MENU_ROW) });
    fetchMock.mockRejectedValue(new Error('discord down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const { request, settle } = post(app, '/api/admin/menus/5/delivered', {
      env: { DISCORD_WEBHOOK_PUBLIC: PUBLIC_WEBHOOK },
    });
    const res = await request;
    await settle();

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalled();
  });

  test.each([
    ['MENU_NOT_TODAY', 409],
    ['MENU_NOT_CLOSED', 409],
    ['MENU_ALREADY_DELIVERED', 409],
    ['MENU_NOT_FOUND', 404],
  ])('answers %s with %i and sends nothing to Discord', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const { request, settle } = post(app, '/api/admin/menus/5/delivered', {
      env: { DISCORD_WEBHOOK_PUBLIC: PUBLIC_WEBHOOK },
    });
    const res = await request;
    await settle();

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/orders/:id/cancel', () => {
  test('cancels any order with the reason given', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/cancel`, {
      body: { note: '  quán báo hết món ' },
    }).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('admin_cancel_order', {
      p_order_id: ORDER_ID,
      p_note: 'quán báo hết món',
    });
  });

  test('works without a body', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/cancel`).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('admin_cancel_order', { p_order_id: ORDER_ID, p_note: '' });
  });

  test.each([
    ['an order id that is not a uuid', '/api/admin/orders/abc/cancel', {}],
    [
      'a reason longer than 200 characters',
      `/api/admin/orders/${ORDER_ID}/cancel`,
      { note: 'x'.repeat(201) },
    ],
  ])('rejects %s', async (_label, path, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, path, { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test('rejects a body that is not valid JSON instead of dropping the reason', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await app.request(
      `/api/admin/orders/${ORDER_ID}/cancel`,
      {
        method: 'POST',
        headers: { Authorization: 'Bearer baro-token', 'Content-Type': 'application/json' },
        body: '{"note":"quán báo hết',
      },
      { APP_URL: 'https://app.example' } as Env,
      createExecutionContext().ctx,
    );

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test.each([
    ['ORDER_NOT_FOUND', 404],
    ['NOT_CANCELLABLE', 409],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/cancel`).request;

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
  });

  test('hides unexpected database errors behind INTERNAL_ERROR', async () => {
    const { app } = buildApp({ rpc: () => fail('column "secret_internal" does not exist') });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/cancel`).request;
    const body = await res.text();

    expect(res.status).toBe(500);
    expect(JSON.parse(body)).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(body).not.toContain('secret_internal');
  });
});

describe('POST /api/admin/transactions/:sepayId/assign', () => {
  test('assigns by order code, upper-casing what the admin typed', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok('matched') });

    const res = await post(app, '/api/admin/transactions/92704/assign', {
      body: { orderCode: 'cma7k2q9' },
    }).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { result: 'matched' } });
    expect(rpc).toHaveBeenCalledWith('admin_assign_transaction', {
      p_sepay_id: 92704,
      p_order_code: 'CMA7K2Q9',
    });
  });

  test('accepts the negative ids of simulated transactions', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok('underpaid') });

    const res = await post(app, '/api/admin/transactions/-1764466560123/assign', {
      body: { orderCode: 'CMA7K2Q9' },
    }).request;

    expect(res.status).toBe(200);
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_sepay_id: -1764466560123 });
  });

  test.each([
    ['a bad order code', '/api/admin/transactions/92704/assign', { orderCode: 'XX' }],
    ['a bad transaction id', '/api/admin/transactions/abc/assign', { orderCode: 'CMA7K2Q9' }],
    ['a zero transaction id', '/api/admin/transactions/0/assign', { orderCode: 'CMA7K2Q9' }],
  ])('rejects %s', async (_label, path, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok('matched') });

    const res = await post(app, path, { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test.each([
    ['TX_NOT_ASSIGNABLE', 409],
    ['ORDER_NOT_FOUND', 404],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, '/api/admin/transactions/92704/assign', {
      body: { orderCode: 'CMA7K2Q9' },
    }).request;

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
  });
});

describe('POST /api/admin/transactions/:sepayId/refund', () => {
  const BODY = { bankBin: '970422', accountNo: '0123 456 789', accountName: 'Nguyễn Văn A' };

  test('queues a manual refund to the account the admin typed', async () => {
    const { app, rpc } = buildApp({
      rpc: () => ok({ ...REFUND_ROW, status: 'pending', done_at: null }),
    });

    const res = await post(app, '/api/admin/transactions/92704/refund', {
      body: { ...BODY, note: 'chuyển nhầm' },
    }).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { id: 7, status: 'pending', doneAt: null } });
    expect(rpc).toHaveBeenCalledWith('refund_unmatched_transaction', {
      p_sepay_id: 92704,
      p_bank_code: '970422',
      p_account_no: '0123456789',
      p_account_name: 'NGUYEN VAN A',
      p_note: 'chuyển nhầm',
    });
  });

  test.each([
    ['an unknown bank', { ...BODY, bankBin: 'MB' }],
    ['a note longer than 200 characters', { ...BODY, note: 'x'.repeat(201) }],
  ])('rejects %s before touching the database', async (_label, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok(REFUND_ROW) });

    const res = await post(app, '/api/admin/transactions/92704/refund', { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/transactions/:sepayId/ignore', () => {
  test('ignores the transaction with the trimmed reason', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok({ sepay_id: 92704, match_status: 'ignored' }) });

    const res = await post(app, '/api/admin/transactions/92704/ignore', {
      body: { note: '  lãi ngân hàng ' },
    }).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { sepayId: 92704, matchStatus: 'ignored' } });
    expect(rpc).toHaveBeenCalledWith('ignore_unmatched_transaction', {
      p_sepay_id: 92704,
      p_note: 'lãi ngân hàng',
    });
  });

  test.each([
    ['no reason', {}],
    ['a blank reason', { note: '   ' }],
    ['a reason longer than 200 characters', { note: 'x'.repeat(201) }],
  ])('rejects %s before touching the database', async (_label, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok(null) });

    const res = await post(app, '/api/admin/transactions/92704/ignore', { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test.each([
    ['TX_NOT_ASSIGNABLE', 409],
    ['NOTE_REQUIRED', 409],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, '/api/admin/transactions/-7/ignore', {
      body: { note: 'tiền giả lập' },
    }).request;

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
  });
});

describe('POST /api/admin/suspects/:sepayId/accept', () => {
  const REASON = { note: ' app ngân hàng có 2 khoản ' };

  test('records the suspected transaction with the reason and the admin from the token', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok('no_order') });

    const res = await post(app, '/api/admin/suspects/-1764466560123/accept', {
      // Gửi kèm id admin khác trong body: Worker phải bỏ qua, chỉ dùng id từ JWT.
      body: { ...REASON, adminId: LAN.id },
    }).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { result: 'no_order' } });
    expect(rpc).toHaveBeenCalledWith('accept_suspect_transaction', {
      p_sepay_id: -1764466560123,
      p_admin_id: BARO.id,
      p_note: 'app ngân hàng có 2 khoản',
    });
  });

  test.each([
    ['SUSPECT_NOT_FOUND', 404],
    ['SUSPECT_RESOLVED', 409],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, '/api/admin/suspects/92704/accept', { body: REASON }).request;

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
  });

  test.each([
    ['a bad id', '/api/admin/suspects/0/accept', REASON],
    ['no reason', '/api/admin/suspects/92704/accept', {}],
    ['a blank reason', '/api/admin/suspects/92704/accept', { note: '  ' }],
  ])('rejects %s before touching the database', async (_label, path, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok('no_order') });

    const res = await post(app, path, { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/suspects/:sepayId/dismiss', () => {
  test('marks it a real duplicate with the trimmed reason', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok({ sepay_id: 92704 }) });

    const res = await post(app, '/api/admin/suspects/92704/dismiss', {
      body: { note: '  trùng với GD 92700 ' },
    }).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { sepayId: 92704, resolution: 'dismissed' } });
    expect(rpc).toHaveBeenCalledWith('dismiss_suspect_transaction', {
      p_sepay_id: 92704,
      p_admin_id: BARO.id,
      p_note: 'trùng với GD 92700',
    });
  });

  test('needs a reason', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(null) });

    const res = await post(app, '/api/admin/suspects/92704/dismiss', { body: { note: ' ' } })
      .request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/refunds/:id/done', () => {
  test('marks the refund done', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(REFUND_ROW) });

    const res = await post(app, '/api/admin/refunds/7/done').request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      data: { id: 7, status: 'done', doneAt: '2026-11-30T06:00:00+00:00' },
    });
    expect(rpc).toHaveBeenCalledWith('mark_refund_done', { p_refund_id: 7 });
  });

  test.each([
    ['REFUND_ALREADY_DONE', 409],
    ['REFUND_NOT_FOUND', 404],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, '/api/admin/refunds/7/done').request;

    expect(res.status).toBe(status);
  });

  test.each(['0', '007', '-1', '1.5', '99999999999999999'])(
    'rejects the refund id %s',
    async (id) => {
      const { app, rpc } = buildApp({ rpc: () => ok(REFUND_ROW) });

      const res = await post(app, `/api/admin/refunds/${id}/done`).request;

      expect(res.status).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
    },
  );
});

describe('admin operations need an admin', () => {
  test.each([
    '/api/admin/menus/5/delivered',
    `/api/admin/orders/${ORDER_ID}/cancel`,
    '/api/admin/transactions/92704/assign',
    '/api/admin/transactions/92704/refund',
    '/api/admin/transactions/92704/ignore',
    '/api/admin/suspects/92704/accept',
    '/api/admin/suspects/92704/dismiss',
    '/api/admin/refunds/7/done',
  ])('refuses a normal user on %s', async (path) => {
    const { app, rpc } = buildApp({ rpc: () => ok(MENU_ROW) });

    const res = await post(app, path, { token: 'lan-token', body: {} }).request;

    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/admin/orders/:id/swap', () => {
  const PAID_ORDER = { ...ORDER_ROW, status: 'paid' };
  const SWAP = { orderItemId: 41, qty: 2, toMenuItemId: 12, note: '  quán báo hết cá ' };

  test('swaps the dish with the admin from the token, never from the body', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(PAID_ORDER) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/swap`, {
      body: { ...SWAP, adminId: LAN.id },
    }).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('admin_swap_order_item', {
      p_admin_id: BARO.id,
      p_order_id: ORDER_ID,
      p_order_item_id: 41,
      p_qty: 2,
      p_to_menu_item_id: 12,
      p_note: 'quán báo hết cá',
    });
  });

  test('swaps to a dish from the catalog without a note', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(PAID_ORDER) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/swap`, {
      body: { orderItemId: 41, qty: 1, toDishId: 3 },
    }).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('admin_swap_order_item', {
      p_admin_id: BARO.id,
      p_order_id: ORDER_ID,
      p_order_item_id: 41,
      p_qty: 1,
      p_to_dish_id: 3,
      p_note: '',
    });
  });

  test.each([
    ['ORDER_ITEM_NOT_FOUND', 404],
    ['SWAP_TARGET_NOT_FOUND', 404],
    ['ORDER_NOT_FOUND', 404],
    ['ORDER_NOT_SWAPPABLE', 409],
    ['SWAP_SAME_DISH', 409],
    ['INVALID_QTY', 409],
    ['MENU_ALREADY_DELIVERED', 409],
  ])('answers %s with %i', async (code, status) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/swap`, { body: SWAP }).request;

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: { code } });
  });

  test.each([
    ['an order id that is not a uuid', '/api/admin/orders/abc/swap', SWAP],
    ['no replacement dish', `/api/admin/orders/${ORDER_ID}/swap`, { orderItemId: 41, qty: 1 }],
    [
      'two replacement dishes',
      `/api/admin/orders/${ORDER_ID}/swap`,
      { orderItemId: 41, qty: 1, toMenuItemId: 12, toDishId: 3 },
    ],
    ['zero portions', `/api/admin/orders/${ORDER_ID}/swap`, { ...SWAP, qty: 0 }],
    ['too many portions', `/api/admin/orders/${ORDER_ID}/swap`, { ...SWAP, qty: 51 }],
    ['a missing line id', `/api/admin/orders/${ORDER_ID}/swap`, { qty: 1, toMenuItemId: 12 }],
    [
      'a note over 200 characters',
      `/api/admin/orders/${ORDER_ID}/swap`,
      { ...SWAP, note: 'x'.repeat(201) },
    ],
  ])('rejects %s before touching the database', async (_label, path, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok(PAID_ORDER) });

    const res = await post(app, path, { body }).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test('is admin only', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(PAID_ORDER) });

    const res = await post(app, `/api/admin/orders/${ORDER_ID}/swap`, {
      token: 'lan-token',
      body: SWAP,
    }).request;

    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });
});
