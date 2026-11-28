import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  fetchRecentTransactions,
  parseSepayMoney,
  SEPAY_TRANSACTIONS_URL,
  SepayApiError,
  toIncomingTransaction,
} from './sepay-api';

/** Một giao dịch như ví dụ trong tài liệu SePay (mọi giá trị là chuỗi). */
const API_TX = {
  id: '49682',
  bank_brand_name: 'Vietcombank',
  account_number: '0123456789',
  transaction_date: '2026-11-30 09:41:12',
  amount_out: '0.00',
  amount_in: '124000.00',
  accumulated: '1200541768.00',
  transaction_content: 'CMA7K2Q9 chuyen tien com',
  reference_number: 'FT26334123456',
  code: 'CMA7K2Q9',
  sub_account: null,
  bank_account_id: '19',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseSepayMoney', () => {
  test.each([
    ['124000.00', 124000],
    ['124000', 124000],
    [124000, 124000],
    ['124000.5', null],
    ['-5.00', null],
    ['abc', null],
    ['3000000000.00', null],
  ])('reads %s as %s', (input, expected) => {
    expect(parseSepayMoney(input)).toBe(expected);
  });
});

describe('toIncomingTransaction', () => {
  test('turns an incoming API transaction into a webhook-shaped payload', () => {
    const parsed = toIncomingTransaction(API_TX);

    expect(parsed.kind).toBe('incoming');
    if (parsed.kind !== 'incoming') return;
    expect(parsed.transaction.raw).toEqual({
      id: 49682,
      gateway: 'Vietcombank',
      transactionDate: '2026-11-30 09:41:12',
      accountNumber: '0123456789',
      subAccount: null,
      code: 'CMA7K2Q9',
      content: 'CMA7K2Q9 chuyen tien com',
      transferType: 'in',
      transferAmount: 124000,
      referenceCode: 'FT26334123456',
      source: 'reconcile',
    });
    expect(parsed.transaction.payload.id).toBe(49682);
  });

  test('ignores money going out', () => {
    expect(toIncomingTransaction({ ...API_TX, amount_in: '0.00', amount_out: '50000.00' })).toEqual(
      {
        kind: 'outgoing',
      },
    );
  });

  test.each([
    ['a missing id', { ...API_TX, id: '' }],
    ['a zero id', { ...API_TX, id: '0' }],
    ['an impossible date', { ...API_TX, transaction_date: '2026-13-45 99:00:00' }],
    ['a fractional amount', { ...API_TX, amount_in: '100.50' }],
    ['not an object', 'oops'],
  ])('marks %s as invalid instead of guessing', (_label, item) => {
    expect(toIncomingTransaction(item)).toEqual({ kind: 'invalid' });
  });
});

describe('fetchRecentTransactions', () => {
  test('asks SePay for transactions since the given Vietnam time, with the token', async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: 200, transactions: [API_TX] }));
    vi.stubGlobal('fetch', fetchMock);

    const items = await fetchRecentTransactions('secret-token', '2026-11-30 08:15:00');

    expect(items).toEqual([API_TX]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.origin + url.pathname).toBe(SEPAY_TRANSACTIONS_URL);
    expect(url.searchParams.get('transaction_date_min')).toBe('2026-11-30 08:15:00');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
  });

  test.each([
    [429, 'rate_limited'],
    [401, 'unauthorized'],
    [500, 'http_error'],
  ])('reports HTTP %i as %s without the token in the message', async (status, failure) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status })),
    );

    const error = await fetchRecentTransactions('secret-token', '2026-11-30 08:15:00').catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(SepayApiError);
    expect((error as SepayApiError).failure).toBe(failure);
    expect((error as Error).message).not.toContain('secret-token');
  });

  test('reports a body without a transaction list as a bad response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { status: 200 })),
    );

    await expect(fetchRecentTransactions('t', '2026-11-30 08:15:00')).rejects.toMatchObject({
      failure: 'bad_response',
    });
  });

  test('reports a network failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );

    await expect(fetchRecentTransactions('t', '2026-11-30 08:15:00')).rejects.toMatchObject({
      failure: 'network',
    });
  });
});
