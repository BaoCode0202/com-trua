import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../app';
import { signSepayPayload } from '../lib/sepay-signature';
import { createFakeDb, type FakeDbOptions, type FakeResult } from '../test/fake-db';

const SECRET = 'sepay-test-secret';
const SHOP_ACCOUNT = '0123456789';
const ADMIN_WEBHOOK = 'https://discord.example/api/webhooks/9/admin';
const NOW_MS = Date.parse('2026-11-30T01:40:00Z');

const PAYLOAD = {
  id: 92704,
  gateway: 'MBBank',
  transactionDate: '2026-11-30 08:40:00',
  accountNumber: SHOP_ACCOUNT,
  subAccount: '',
  code: 'CMA7K2Q9',
  content: 'CMA7K2Q9 chuyen tien com',
  transferType: 'in',
  description: 'NGUYEN VAN A chuyen tien',
  transferAmount: 124000,
  accumulated: 5124000,
  referenceCode: 'FT26334123456',
};

const ok = (data: unknown): FakeResult => ({ data, error: null });

function buildApp(options: FakeDbOptions = {}) {
  const fake = createFakeDb({ shopAccountNo: SHOP_ACCOUNT, rpc: () => ok('matched'), ...options });
  return { app: createApp(fake.getDb), ...fake };
}

// Ký như SePay; hàm ký đã được đối chiếu với giá trị tham chiếu ở sepay-signature.test.ts.
function sign(body: string, timestamp: string, secret = SECRET): Promise<string> {
  return signSepayPayload(secret, timestamp, new TextEncoder().encode(body));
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

interface SendOptions {
  body?: string;
  timestamp?: string;
  signature?: string | null;
  /** Ký bằng secret khác, hoặc ký một body khác với body gửi đi. */
  signWith?: { secret?: string; body?: string };
  env?: Partial<Env>;
}

async function send(app: ReturnType<typeof buildApp>['app'], options: SendOptions = {}) {
  const body = options.body ?? JSON.stringify(PAYLOAD);
  const timestamp = options.timestamp ?? String(Math.floor(NOW_MS / 1000));
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-SePay-Timestamp': timestamp,
  };
  const signature =
    options.signature === undefined
      ? await sign(options.signWith?.body ?? body, timestamp, options.signWith?.secret)
      : options.signature;
  if (signature !== null) headers['X-SePay-Signature'] = signature;
  const { ctx, settle } = createExecutionContext();
  const env = { SEPAY_WEBHOOK_SECRET: SECRET, APP_URL: 'https://app.example', ...options.env };
  const request = app.request(
    '/api/webhooks/sepay',
    { method: 'POST', headers, body },
    env as Env,
    ctx,
  );
  return { request, settle };
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW_MS);
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('POST /api/webhooks/sepay: authentication', () => {
  test('records a signed payment and answers exactly what SePay expects', async () => {
    // Arrange
    const { app, rpc } = buildApp();

    // Act
    const { request, settle } = await send(app);
    const res = await request;
    await settle();

    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(rpc).toHaveBeenCalledWith('apply_bank_transaction', { p: PAYLOAD });
  });

  test('needs no login and is never rate limited', async () => {
    const limiter = { limit: vi.fn(async () => ({ success: false })) };
    const { app, getUser } = buildApp();

    const res = await (
      await send(app, { env: { API_LIMITER: limiter, ORDER_LIMITER: limiter } as never })
    ).request;

    expect(res.status).toBe(200);
    expect(getUser).not.toHaveBeenCalled();
    expect(limiter.limit).not.toHaveBeenCalled();
  });

  test.each([
    ['no signature header', { signature: null }],
    ['a signature made with another secret', { signWith: { secret: 'stolen' } }],
    [
      'a body changed after signing',
      {
        body: JSON.stringify({ ...PAYLOAD, transferAmount: 999000 }),
        signWith: { body: JSON.stringify(PAYLOAD) },
      },
    ],
  ])('rejects %s with 401 before touching the database', async (_label, options) => {
    const { app, rpc, selectSettings } = buildApp();

    const res = await (await send(app, options)).request;

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ success: false });
    expect(rpc).not.toHaveBeenCalled();
    expect(selectSettings).not.toHaveBeenCalled();
  });

  test('rejects a correctly signed request that is more than an hour old (replay)', async () => {
    const { app, rpc } = buildApp();
    const old = String(Math.floor(NOW_MS / 1000) - 3601);

    const res = await (await send(app, { timestamp: old })).request;

    expect(res.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  test('refuses to process anything while the secret is not configured', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, rpc } = buildApp();

    const res = await (await send(app, { env: { SEPAY_WEBHOOK_SECRET: '  ' } })).request;

    expect(res.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalled();
  });

  test('still accepts a SePay retry signed half an hour ago (the database dedupes replays)', async () => {
    const { app, rpc } = buildApp();
    const retry = String(Math.floor(NOW_MS / 1000) - 30 * 60);

    const res = await (await send(app, { timestamp: retry })).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  test('treats a secret that is too short as not configured', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, rpc } = buildApp();

    const res = await (
      await send(app, { env: { SEPAY_WEBHOOK_SECRET: 'short' }, signWith: { secret: 'short' } })
    ).request;

    expect(res.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });

  test('stops reading a streamed body without Content-Length once it is too large', async () => {
    const { app, rpc } = buildApp();
    const chunk = new TextEncoder().encode('x'.repeat(16 * 1024));
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 10) controller.close();
        else {
          sent += 1;
          controller.enqueue(chunk);
        }
      },
    });
    const request = new Request('http://localhost/api/webhooks/sepay', {
      method: 'POST',
      headers: {
        'X-SePay-Timestamp': String(NOW_MS / 1000),
        'X-SePay-Signature': 'sha256=' + '0'.repeat(64),
      },
      body: stream,
      duplex: 'half',
    } as RequestInit);

    const res = await app.fetch(
      request,
      { SEPAY_WEBHOOK_SECRET: SECRET } as Env,
      createExecutionContext().ctx,
    );

    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(10);
    expect(rpc).not.toHaveBeenCalled();
  });

  test('rejects an oversized body', async () => {
    const { app, rpc } = buildApp();

    const res = await (
      await send(app, {
        body: JSON.stringify({ ...PAYLOAD, content: 'x'.repeat(70_000) }),
      })
    ).request;

    expect(res.status).toBe(413);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/webhooks/sepay: payload', () => {
  test.each([
    ['a body that is not JSON', 'not json'],
    ['a missing amount', JSON.stringify({ ...PAYLOAD, transferAmount: undefined })],
    ['a negative amount', JSON.stringify({ ...PAYLOAD, transferAmount: -5000 })],
    ['a fractional amount', JSON.stringify({ ...PAYLOAD, transferAmount: 1000.5 })],
    [
      'a date in another format',
      JSON.stringify({ ...PAYLOAD, transactionDate: '2026-11-30T08:40:00Z' }),
    ],
    ['an unknown transfer type', JSON.stringify({ ...PAYLOAD, transferType: 'refund' })],
  ])('rejects %s with 400 and logs only the field names', async (_label, body) => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { app, rpc } = buildApp();

    const res = await (await send(app, { body })).request;

    expect(res.status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    expect(warned.mock.calls.flat().join(' ')).not.toContain(SHOP_ACCOUNT);
  });

  test('acknowledges the "Gửi thử" sample (id 0) without recording it', async () => {
    const { app, rpc } = buildApp();

    const res = await (await send(app, { body: JSON.stringify({ ...PAYLOAD, id: 0 }) })).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(rpc).not.toHaveBeenCalled();
  });

  test('records a payment whose content the bank left empty (null)', async () => {
    const { app, rpc } = buildApp();

    const res = await (
      await send(app, { body: JSON.stringify({ ...PAYLOAD, content: null }) })
    ).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  test('acknowledges money going out without recording it', async () => {
    const { app, rpc } = buildApp();

    const res = await (
      await send(app, { body: JSON.stringify({ ...PAYLOAD, transferType: 'out' }) })
    ).request;

    expect(res.status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('POST /api/webhooks/sepay: shop account', () => {
  test('ignores money into another account of the same SePay company, logging only the last digits', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { app, rpc } = buildApp();

    const res = await (
      await send(app, {
        body: JSON.stringify({ ...PAYLOAD, accountNumber: '9999999999' }),
      })
    ).request;

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(rpc).not.toHaveBeenCalled();
    const logged = warned.mock.calls.flat().join(' ');
    expect(logged).toContain('…9999');
    expect(logged).toContain('…6789');
    expect(logged).not.toContain('9999999999');
    expect(logged).not.toContain(SHOP_ACCOUNT);
  });

  test('accepts money paid into the virtual account (VA) saved in the settings', async () => {
    const { app, rpc } = buildApp({ shopAccountNo: 'VA0042' });
    const body = JSON.stringify({ ...PAYLOAD, accountNumber: '8888888888', subAccount: 'VA0042' });

    const res = await (await send(app, { body })).request;

    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  test('asks SePay to retry later while no shop account is saved, instead of dropping the money', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, rpc } = buildApp({ shopAccountNo: '' });

    const res = await (await send(app)).request;

    expect(res.status).toBe(503);
    expect(rpc).not.toHaveBeenCalled();
    expect(logged).toHaveBeenCalled();
  });
});

describe('POST /api/webhooks/sepay: recording and notifying', () => {
  test('tells #com-admin about the payment, with mentions disabled', async () => {
    const { app } = buildApp({ rpc: () => ok('underpaid'), matchedOrderCode: 'CMA7K2Q9' });

    const { request, settle } = await send(app, { env: { DISCORD_WEBHOOK_ADMIN: ADMIN_WEBHOOK } });
    await request;
    await settle();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(ADMIN_WEBHOOK);
    const sent = JSON.parse(String(init.body));
    expect(sent.allowed_mentions).toEqual({ parse: [] });
    expect(sent.content).toContain('Chuyển thiếu');
    expect(sent.content).toContain('124.000đ');
    expect(sent.content).toContain('đơn CMA7K2Q9');
    expect(sent.flags).toBe(4);
  });

  test('stays quiet on a duplicate delivery of the same transaction', async () => {
    const { app } = buildApp({ rpc: () => ok('duplicate') });

    const { request, settle } = await send(app, { env: { DISCORD_WEBHOOK_ADMIN: ADMIN_WEBHOOK } });
    const res = await request;
    await settle();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('still acknowledges the payment when Discord is down', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError('Discord down'));
    const { app } = buildApp();

    const { request, settle } = await send(app, { env: { DISCORD_WEBHOOK_ADMIN: ADMIN_WEBHOOK } });
    const res = await request;
    await settle();

    expect(res.status).toBe(200);
  });

  test('answers 500 on a database error so SePay sends it again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app } = buildApp({
      rpc: () => ({ data: null, error: { message: 'connection reset' } }),
    });

    const res = await (await send(app)).request;

    expect(res.status).toBe(500);
  });

  test('answers 500 when the settings cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { app, rpc } = buildApp({ settingsFailure: { message: 'timeout' } });

    const res = await (await send(app)).request;

    expect(res.status).toBe(500);
    expect(rpc).not.toHaveBeenCalled();
  });
});
