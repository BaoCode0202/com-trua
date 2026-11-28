import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Json } from '@shared/db.types';
import { SepayApiError } from '../lib/sepay-api';
import type { ReconcileOutcome } from './cron-repository';
import { CRON_ENV, createFakeCronRepo, discordMessages } from '../test/fake-cron-repo';
import { isReconcileTick, MAX_RECONCILED_PER_RUN, reconcileSepay } from './reconcile';

const ADMIN = 'https://discord.example/api/webhooks/2/admin';
const NOW = new Date('2026-11-30T03:15:00Z');
const SHOP_ACCOUNT = '0123456789';

function apiTx(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id: String(id),
    bank_brand_name: 'Vietcombank',
    account_number: SHOP_ACCOUNT,
    transaction_date: '2026-11-30 09:41:12',
    amount_out: '0.00',
    amount_in: '45000.00',
    transaction_content: `com ${id}`,
    reference_number: `FT${id}`,
    code: null,
    sub_account: null,
    ...overrides,
  };
}

let fetchMock: ReturnType<typeof vi.fn>;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('isReconcileTick', () => {
  test('runs on the quarter hours only', () => {
    expect(isReconcileTick(new Date('2026-11-30T03:15:00Z'))).toBe(true);
    expect(isReconcileTick(new Date('2026-11-30T03:00:00Z'))).toBe(true);
    expect(isReconcileTick(new Date('2026-11-30T03:05:00Z'))).toBe(false);
  });
});

describe('reconcileSepay: when it cannot run', () => {
  test('skips without a SePay token', async () => {
    const repo = createFakeCronRepo();
    const fetchTransactions = vi.fn(async () => []);

    const report = await reconcileSepay(
      { repo, env: { ...CRON_ENV, SEPAY_API_TOKEN: ' ' }, now: NOW },
      fetchTransactions,
    );

    expect(report).toEqual({ status: 'skipped', reason: 'no_token' });
    expect(fetchTransactions).not.toHaveBeenCalled();
  });

  test('skips until Settings has the account that receives money', async () => {
    const repo = createFakeCronRepo({}, { shopAccountNo: '' });
    const fetchTransactions = vi.fn(async () => []);

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, fetchTransactions);

    expect(report).toEqual({ status: 'skipped', reason: 'no_shop_account' });
    expect(fetchTransactions).not.toHaveBeenCalled();
  });

  test('skips this round when SePay says slow down', async () => {
    const repo = createFakeCronRepo();
    const fetchTransactions = vi.fn(async () => {
      throw new SepayApiError('rate_limited', 429);
    });

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, fetchTransactions);

    expect(report).toEqual({ status: 'skipped', reason: 'rate_limited' });
  });

  test('fails the round on any other API error', async () => {
    const repo = createFakeCronRepo();
    const fetchTransactions = vi.fn(async () => {
      throw new SepayApiError('unauthorized', 401);
    });

    await expect(
      reconcileSepay({ repo, env: CRON_ENV, now: NOW }, fetchTransactions),
    ).rejects.toThrow('unauthorized');
  });
});

describe('reconcileSepay: shop account', () => {
  test('records only the incoming shop transactions the database is missing', async () => {
    // Arrange
    const repo = createFakeCronRepo({
      existingSepayIds: vi.fn(async () => new Set([501])),
      reconcileTransaction: vi.fn<(raw: Json) => Promise<ReconcileOutcome>>(async () => ({
        result: 'matched',
        orderCode: 'CMA7K2Q9',
      })),
    });
    const items = [
      apiTx(501),
      apiTx(502, { transaction_content: 'CMA7K2Q9 com trua' }),
      apiTx(503, { amount_in: '0.00', amount_out: '45000.00' }),
      apiTx(504, { transaction_date: 'hôm qua' }),
    ];

    // Act
    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => items);

    // Assert
    expect(report).toEqual({ status: 'done', reconciled: 1, suspects: 0, failed: 0, alerts: 0 });
    expect(repo.existingSepayIds).toHaveBeenCalledWith([501, 502]);
    expect(repo.reconcileTransaction).toHaveBeenCalledOnce();
    expect(repo.reconcileTransaction.mock.calls[0]?.[0]).toMatchObject({
      id: 502,
      transferAmount: 45000,
      source: 'reconcile',
    });
    expect(discordMessages(fetchMock, ADMIN)[0]).toContain(
      '• Đã nhận đủ: 45.000đ · đơn CMA7K2Q9 · `CMA7K2Q9 com trua`',
    );
    expect(warn).toHaveBeenCalledWith(
      'Đối soát SePay: 4 giao dịch đọc được, 2 của quán, bù 1, nghi trùng 0, lỗi 0, sai dạng 1.',
    );
  });

  test('matches the shop by its virtual account too', async () => {
    const repo = createFakeCronRepo({}, { shopAccountNo: 'VCB0011ABC004' });

    await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      apiTx(601, { account_number: '1017588888', sub_account: 'VCB0011ABC004' }),
    ]);

    expect(repo.reconcileTransaction).toHaveBeenCalledOnce();
  });

  test('tells the admins about a suspected duplicate the database refused to record', async () => {
    const repo = createFakeCronRepo({
      reconcileTransaction: vi.fn(async () => ({
        result: 'duplicate_suspect' as const,
        orderCode: null,
      })),
    });

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      apiTx(701),
    ]);

    expect(report).toMatchObject({ reconciled: 0, suspects: 1 });
    expect(discordMessages(fetchMock, ADMIN)[0]).toContain('Nghi trùng một giao dịch đã ghi');
  });

  test('keeps going after one transaction fails, reports what was recorded, then fails', async () => {
    const reconcileTransaction = vi
      .fn<(raw: Json) => Promise<ReconcileOutcome>>()
      .mockRejectedValueOnce(new Error('Cron: reconcile_bank_transaction lỗi: timeout'))
      .mockResolvedValueOnce({ result: 'no_order', orderCode: null });
    const repo = createFakeCronRepo({ reconcileTransaction });

    const run = reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      apiTx(711),
      apiTx(712),
    ]);

    await expect(run).rejects.toThrow('timeout');
    expect(reconcileTransaction).toHaveBeenCalledTimes(2);
    expect(discordMessages(fetchMock, ADMIN)[0]).toContain('1 giao dịch webhook chưa ghi nhận');
  });

  test(`records at most ${MAX_RECONCILED_PER_RUN} per round, oldest first`, async () => {
    const repo = createFakeCronRepo();
    const items = Array.from({ length: 15 }, (_, index) => apiTx(900 - index));

    await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => items);

    expect(repo.reconcileTransaction).toHaveBeenCalledTimes(MAX_RECONCILED_PER_RUN);
    expect(repo.reconcileTransaction.mock.calls[0]?.[0]).toMatchObject({ id: 886 });
  });
});

describe('reconcileSepay: other accounts', () => {
  const foreignWithCode = apiTx(801, {
    account_number: '9988776655',
    transaction_content: 'tien com cma7k2q9',
  });

  test('warns the admins once when a real order code lands in another account', async () => {
    const repo = createFakeCronRepo({
      existingOrderCodes: vi.fn(async () => new Set(['CMA7K2Q9'])),
    });

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      foreignWithCode,
    ]);

    expect(report).toMatchObject({ alerts: 1 });
    expect(repo.reconcileTransaction).not.toHaveBeenCalled();
    expect(repo.claimForeignAccountAlerts).toHaveBeenCalledWith([801]);
    const [alert] = discordMessages(fetchMock, ADMIN);
    expect(alert).toContain('•••• 6655');
    expect(alert).not.toContain('9988776655');
  });

  test('stays quiet when it already warned about that transaction', async () => {
    const repo = createFakeCronRepo({
      existingOrderCodes: vi.fn(async () => new Set(['CMA7K2Q9'])),
      claimForeignAccountAlerts: vi.fn(async () => []),
    });

    await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [foreignWithCode]);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('gives the alert back when Discord is down, so the next round warns again', async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));
    const repo = createFakeCronRepo({
      existingOrderCodes: vi.fn(async () => new Set(['CMA7K2Q9'])),
    });

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      foreignWithCode,
    ]);

    expect(report).toMatchObject({ alerts: 0 });
    expect(repo.releaseClaims).toHaveBeenCalledWith('foreign_alert', [801]);
  });

  test('claims no alert without the admin webhook', async () => {
    const repo = createFakeCronRepo({
      existingOrderCodes: vi.fn(async () => new Set(['CMA7K2Q9'])),
    });

    await reconcileSepay(
      { repo, env: { ...CRON_ENV, DISCORD_WEBHOOK_ADMIN: '' }, now: NOW },
      async () => [foreignWithCode],
    );

    expect(repo.claimForeignAccountAlerts).not.toHaveBeenCalled();
  });

  test('ignores other accounts when no real order code is involved', async () => {
    const repo = createFakeCronRepo();

    const report = await reconcileSepay({ repo, env: CRON_ENV, now: NOW }, async () => [
      foreignWithCode,
      apiTx(802, { account_number: '9988776655', transaction_content: 'luong thang 11' }),
    ]);

    expect(report).toMatchObject({ alerts: 0 });
    expect(repo.existingOrderCodes).toHaveBeenCalledWith(['CMA7K2Q9']);
    expect(repo.claimForeignAccountAlerts).not.toHaveBeenCalled();
  });
});
