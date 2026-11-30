import { afterEach, describe, expect, test, vi } from 'vitest';

interface QueryResult {
  data?: unknown;
  count?: number | null;
  error: { message: string } | null;
}

// Supabase giả: mỗi bảng trả một kết quả cố định; mọi bộ lọc trả lại chính chuỗi truy vấn.
const db = vi.hoisted(() => ({ results: {} as Record<string, QueryResult> }));

vi.mock('@client/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      const result = db.results[table] ?? { data: [], error: null };
      const chain = Object.assign(Promise.resolve(result), {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        order: () => chain,
        limit: () => chain,
      });
      return chain;
    },
  },
}));

const { fetchBacklogCounts, fetchSuspectTransactions } = await import('./orders-board-repository');

afterEach(() => {
  db.results = {};
  vi.restoreAllMocks();
});

describe('fetchSuspectTransactions', () => {
  test('reads the held transaction from the raw SePay payload, next to the recorded one', async () => {
    db.results.bank_transaction_suspects = {
      error: null,
      data: [
        {
          sepay_id: 1702,
          source: 'reconcile',
          created_at: '2026-11-30T03:00:00Z',
          amount: '30000',
          content: 'chuyen tien',
          code: null,
          transaction_date: '2026-11-30 09:41:12',
          reference_code: 'FT1701',
          bank_transactions: {
            sepay_id: 1701,
            amount: 30000,
            content: 'chuyen tien',
            transaction_date: '2026-11-30T02:41:12+00:00',
            reference_code: 'FT1701',
            orders: { code: 'CMA7K2Q9' },
          },
        },
        {
          sepay_id: -5,
          source: 'something-else',
          created_at: '2026-11-30T03:05:00Z',
          amount: 'not a number',
          content: null,
          code: null,
          transaction_date: null,
          reference_code: null,
          bank_transactions: null,
        },
      ],
    };

    const [suspect, broken] = await fetchSuspectTransactions();

    expect(suspect).toEqual({
      sepayId: 1702,
      source: 'reconcile',
      amount: 30000,
      content: 'chuyen tien',
      code: null,
      transactionDate: '2026-11-30 09:41:12',
      referenceCode: 'FT1701',
      createdAt: '2026-11-30T03:00:00Z',
      match: {
        sepayId: 1701,
        amount: 30000,
        content: 'chuyen tien',
        transactionDate: '2026-11-30T02:41:12+00:00',
        referenceCode: 'FT1701',
        orderCode: 'CMA7K2Q9',
      },
    });
    // Dữ liệu lạ không thành NaN; giao dịch đã ghi kia bị xoá thì không có match.
    expect(broken).toMatchObject({ source: 'webhook', amount: 0, match: null });
  });
});

describe('fetchBacklogCounts', () => {
  test('adds suspects to the backlog', async () => {
    db.results = {
      refunds: { count: 2, error: null },
      bank_transactions: { count: 1, error: null },
      bank_transaction_suspects: { count: 3, error: null },
    };

    expect(await fetchBacklogCounts()).toEqual({ refunds: 2, transactions: 1, suspects: 3 });
  });

  test('keeps the other counts when only the suspects count fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    db.results = {
      refunds: { count: 2, error: null },
      bank_transactions: { count: 1, error: null },
      bank_transaction_suspects: { count: null, error: { message: 'permission denied' } },
    };

    expect(await fetchBacklogCounts()).toEqual({ refunds: 2, transactions: 1, suspects: 0 });
    expect(warn).toHaveBeenCalledOnce();
  });

  test('still fails when a count the badge depends on fails', async () => {
    db.results = {
      refunds: { count: null, error: { message: 'timeout' } },
      bank_transactions: { count: 1, error: null },
      bank_transaction_suspects: { count: 0, error: null },
    };

    await expect(fetchBacklogCounts()).rejects.toMatchObject({ message: 'timeout' });
  });
});
