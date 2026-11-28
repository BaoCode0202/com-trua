import { afterEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../app';
import { createFakeDb, type FakeDbOptions, type FakeResult } from '../test/fake-db';

const LAN = {
  id: '00000000-0000-0000-0000-000000000002',
  email: 'lan@ticketbox.vn',
  email_confirmed_at: '2026-11-27T02:00:00Z',
};
const ORDER_ID = '3f0b6c2e-8a1d-4c5e-9b7a-1d2e3f4a5b6c';
const IDEM = '7b0c1b0e-3f5a-4a59-9a3c-2b6f1d3e4c5a';

const ORDER_ROW = {
  id: ORDER_ID,
  code: 'CMA7K2Q9',
  user_id: LAN.id,
  menu_id: 5,
  status: 'pending_payment',
  total: 124000,
  service_fee: 0,
  paid_amount: 0,
  note: null,
  idempotency_key: IDEM,
  payment_expires_at: '2026-11-30T01:51:00+00:00',
  paid_at: null,
  cancelled_at: null,
  cancelled_by: null,
  cancel_note: null,
  created_at: '2026-11-30T01:36:00+00:00',
};

const VALID_BODY = {
  menuId: 5,
  items: [
    { menuItemId: 11, qty: 1 },
    { menuItemId: 13, qty: 2 },
  ],
  note: 'đặt hộ Minh',
  idempotencyKey: IDEM,
};

const ok = (data: unknown): FakeResult => ({ data, error: null });
const fail = (message: string): FakeResult => ({ data: null, error: { message, code: 'P0001' } });

function buildApp(options: FakeDbOptions = {}) {
  const fake = createFakeDb({
    users: { 'lan-token': LAN },
    roles: { [LAN.id]: 'user' },
    ...options,
  });
  return { app: createApp(fake.getDb), ...fake };
}

function post(app: ReturnType<typeof buildApp>['app'], path: string, body?: unknown, env = {}) {
  return app.request(
    path,
    {
      method: 'POST',
      headers: { Authorization: 'Bearer lan-token', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    },
    env as Env,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /api/orders', () => {
  test('creates the order for the signed-in user and returns its summary', async () => {
    // Arrange
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    // Act
    const res = await post(app, '/api/orders', VALID_BODY);

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      data: {
        id: ORDER_ID,
        code: 'CMA7K2Q9',
        status: 'pending_payment',
        total: 124000,
        paymentExpiresAt: '2026-11-30T01:51:00+00:00',
      },
    });
    expect(rpc).toHaveBeenCalledWith('create_order', {
      p_user_id: LAN.id,
      p_menu_id: 5,
      p_items: [
        { menu_item_id: 11, qty: 1 },
        { menu_item_id: 13, qty: 2 },
      ],
      p_note: 'đặt hộ Minh',
      p_idem: IDEM,
    });
  });

  test('never takes the user from the body', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    await post(app, '/api/orders', { ...VALID_BODY, userId: 'someone-else', p_user_id: 'x' });

    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_user_id: LAN.id });
  });

  test('sends an empty note when there is none, which the database stores as null', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    await post(app, '/api/orders', { ...VALID_BODY, note: undefined });

    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_note: '' });
  });

  test.each([
    ['a body that is not JSON', 'not json'],
    ['no items', { ...VALID_BODY, items: [] }],
    ['a zero quantity', { ...VALID_BODY, items: [{ menuItemId: 11, qty: 0 }] }],
    ['a fractional quantity', { ...VALID_BODY, items: [{ menuItemId: 11, qty: 1.5 }] }],
    ['a missing idempotency key', { ...VALID_BODY, idempotencyKey: undefined }],
    ['an idempotency key that is not a uuid', { ...VALID_BODY, idempotencyKey: 'abc' }],
    ['a note longer than 200 characters', { ...VALID_BODY, note: 'a'.repeat(201) }],
  ])('rejects %s with BAD_REQUEST before touching the database', async (_label, body) => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, '/api/orders', body);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: 'BAD_REQUEST' } });
    expect(rpc).not.toHaveBeenCalled();
  });

  test('tells which dish sold out', async () => {
    const { app } = buildApp({ rpc: () => fail('SOLD_OUT:13') });

    const res = await post(app, '/api/orders', VALID_BODY);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code: 'SOLD_OUT', details: { menuItemId: 13 } } });
  });

  test.each([
    'SHOP_CLOSED',
    'MENU_NOT_OPEN',
    'INVALID_QTY',
    'TOO_MANY_ORDERS',
    'HAS_PENDING_ORDER',
  ])('passes the business error %s through as 409', async (code) => {
    const { app } = buildApp({ rpc: () => fail(code) });

    const res = await post(app, '/api/orders', VALID_BODY);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: { code } });
  });

  test('hides an unexpected database error behind INTERNAL_ERROR', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = buildApp({ rpc: () => fail('deadlock detected') });

    const res = await post(app, '/api/orders', VALID_BODY);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: { code: 'INTERNAL_ERROR' } });
    expect(logged).toHaveBeenCalled();
  });

  test('requires a signed-in user', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await app.request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(VALID_BODY),
    });

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/orders/:id/cancel', () => {
  test('cancels the order of the signed-in user', async () => {
    // Arrange
    const { app, rpc } = buildApp({ rpc: () => ok({ ...ORDER_ROW, status: 'cancelled' }) });

    // Act
    const res = await post(app, `/api/orders/${ORDER_ID}/cancel`);

    // Assert
    expect(res.status).toBe(200);
    expect((await res.json()) as unknown).toMatchObject({
      data: { id: ORDER_ID, status: 'cancelled' },
    });
    expect(rpc).toHaveBeenCalledWith('cancel_order', { p_user_id: LAN.id, p_order_id: ORDER_ID });
  });

  test('rejects an id that is not a uuid', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, '/api/orders/abc/cancel');

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  test.each(['NOT_CANCELLABLE', 'NEED_REFUND_ACCOUNT'])(
    'passes %s through as 409',
    async (code) => {
      const { app } = buildApp({ rpc: () => fail(code) });

      const res = await post(app, `/api/orders/${ORDER_ID}/cancel`);

      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: { code } });
    },
  );
});

describe('rate limits', () => {
  function limiter(success = true) {
    return { limit: vi.fn(async () => ({ success })) };
  }

  test('counts an order once against ORDER_LIMITER, keyed by email', async () => {
    // Arrange
    const orderLimiter = limiter();
    const apiLimiter = limiter();
    const { app } = buildApp({ rpc: () => ok(ORDER_ROW) });

    // Act
    await post(app, '/api/orders', VALID_BODY, {
      ORDER_LIMITER: orderLimiter,
      API_LIMITER: apiLimiter,
    });

    // Assert
    expect(orderLimiter.limit).toHaveBeenCalledTimes(1);
    expect(orderLimiter.limit).toHaveBeenCalledWith({ key: 'lan@ticketbox.vn' });
    expect(apiLimiter.limit).not.toHaveBeenCalled();
  });

  test('also limits cancelling with ORDER_LIMITER', async () => {
    const orderLimiter = limiter();
    const { app } = buildApp({ rpc: () => ok(ORDER_ROW) });

    await post(app, `/api/orders/${ORDER_ID}/cancel`, undefined, {
      ORDER_LIMITER: orderLimiter,
      API_LIMITER: limiter(),
    });

    expect(orderLimiter.limit).toHaveBeenCalledTimes(1);
  });

  test('answers 429 RATE_LIMITED without calling the database when over the limit', async () => {
    const { app, rpc } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, '/api/orders', VALID_BODY, {
      ORDER_LIMITER: limiter(false),
      API_LIMITER: limiter(),
    });

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: { code: 'RATE_LIMITED' } });
    expect(rpc).not.toHaveBeenCalled();
  });

  test('lets the request through when the limiter itself fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = { limit: vi.fn(async () => Promise.reject(new TypeError('binding down'))) };
    const { app } = buildApp({ rpc: () => ok(ORDER_ROW) });

    const res = await post(app, '/api/orders', VALID_BODY, {
      ORDER_LIMITER: broken,
      API_LIMITER: limiter(),
    });

    expect(res.status).toBe(200);
  });

  test('limits the rest of the API, admin included, with API_LIMITER', async () => {
    const apiLimiter = limiter(false);
    const { app } = buildApp();

    const res = await post(app, '/api/admin/menus/5/publish', undefined, {
      ORDER_LIMITER: limiter(),
      API_LIMITER: apiLimiter,
    });

    expect(res.status).toBe(429);
    expect(apiLimiter.limit).toHaveBeenCalledWith({ key: 'lan@ticketbox.vn' });
  });

  test('never limits the health check', async () => {
    const apiLimiter = limiter(false);
    const { app } = buildApp();

    const res = await app.request('/api/health', {}, { API_LIMITER: apiLimiter } as unknown as Env);

    expect(res.status).toBe(200);
    expect(apiLimiter.limit).not.toHaveBeenCalled();
  });
});
