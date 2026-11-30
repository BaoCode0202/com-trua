import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { FetchLike } from '../lib/google-sheets';
import { generateTestKeyPair, serviceAccountJson } from '../test/service-account';
import {
  datesToBackUp,
  healthCells,
  isSheetsBackupTick,
  orderCells,
  runSheetsBackup,
  SHEET_TABS,
} from './sheets-backup';
import type {
  BackupKind,
  OrderSheetRow,
  RefundSheetRow,
  SheetsRepository,
  TransactionSheetRow,
} from './sheets-repository';

const MB = 1024 * 1024;
let serviceAccountKey = '';

beforeAll(async () => {
  serviceAccountKey = serviceAccountJson((await generateTestKeyPair()).privatePem);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ORDER_ROW: OrderSheetRow = {
  menu_date: '2026-11-30',
  order_code: 'CMAS2LQT',
  customer_name: 'Bảo',
  customer_email: 'bao@ticketbox.vn',
  dish_name: 'Gà rang gừng',
  qty: 1,
  unit_price: 49000,
  swapped_from: 'Cá kho riềng',
  service_fee: 0,
  order_total: 49000,
  paid_amount: 49000,
  status: 'paid',
  is_simulated: false,
  created_at: '2026-11-30 09:12:00',
  paid_at: '2026-11-30 09:13:02',
  note: null,
  cancelled_by: null,
  cancel_note: null,
};
const TX_ROW: TransactionSheetRow = {
  transaction_at: '2026-11-30 09:13:00',
  sepay_id: 103627006,
  amount: 49000,
  content: 'SEVQR CMAS2LQT',
  reference_code: 'FT1',
  order_code: 'CMAS2LQT',
  match_status: 'matched',
  admin_note: null,
  is_simulated: false,
};
const REFUND_ROW: RefundSheetRow = {
  done_at: '2026-11-30 14:00:00',
  created_at: '2026-11-30 10:00:00',
  order_code: 'CMZ5M3RT',
  customer_name: 'Lan',
  amount: 45000,
  reason: 'admin_cancel',
  bank_code: '970415',
  account_no_last4: '****6789',
  account_name: 'NGUYEN THI LAN',
  note: null,
};

function fakeRepo(state: Partial<Record<BackupKind, string>>, sizeBytes = 13 * MB) {
  const marks: [BackupKind, string][] = [];
  const asked: string[] = [];
  const repo: SheetsRepository = {
    backupState: async () => state,
    orderRows: async (date) => {
      asked.push(`orders:${date}`);
      return date === '2026-11-30' ? [ORDER_ROW] : [];
    },
    transactionRows: async (date) => (date === '2026-11-30' ? [TX_ROW] : []),
    refundRows: async (date) => (date === '2026-11-30' ? [REFUND_ROW] : []),
    databaseSizeBytes: async () => sizeBytes,
    markBackedUp: async (kind, date) => {
      marks.push([kind, date]);
    },
  };
  return { repo, marks, asked };
}

/** Google giả: cấp token, Sheet đã có sẵn tab "Đơn"; ghi lại mọi lần ghi dòng. */
function fakeGoogle() {
  const appended: { tab: string; values: unknown[][] }[] = [];
  const createdTabs: string[] = [];
  const fetchImpl = vi.fn<FetchLike>(async (url, init) => {
    const json = (body: unknown) =>
      new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
    if (url === 'https://oauth2.googleapis.com/token') return json({ access_token: 'tok' });
    if (url.endsWith('?fields=sheets.properties.title')) {
      return json({ sheets: [{ properties: { title: 'Đơn' } }] });
    }
    if (url.endsWith(':batchUpdate')) {
      const body = JSON.parse(String(init?.body)) as {
        requests: { addSheet: { properties: { title: string } } }[];
      };
      createdTabs.push(...body.requests.map((r) => r.addSheet.properties.title));
      return json({});
    }
    const match = /\/values\/(.+):append/.exec(url);
    if (match?.[1]) {
      const tab = decodeURIComponent(match[1]).replace(/^'|'$/g, '');
      const body = JSON.parse(String(init?.body)) as { values: unknown[][] };
      appended.push({ tab, values: body.values });
      return json({});
    }
    return new Response('not found', { status: 404 });
  });
  return { fetchImpl, appended, createdTabs };
}

function env(overrides: Partial<Env> = {}): Env {
  return {
    GOOGLE_SHEETS_SA_KEY: serviceAccountKey,
    GOOGLE_SHEETS_ID: 'sheet-1',
    ...overrides,
  } as Env;
}

// 2:05 sáng 01/12 giờ Việt Nam: sao lưu tới hết hôm qua (30/11).
const BACKUP_TICK = new Date('2026-11-30T19:05:00Z');

describe('isSheetsBackupTick', () => {
  test.each([
    ['2026-11-30T19:00:00Z', true],
    ['2026-11-30T19:55:00Z', true],
    ['2026-11-30T20:00:00Z', false],
    ['2026-11-30T18:59:59Z', false],
    ['2026-11-30T16:00:00Z', false],
  ])('%s is in the 2:00 VN backup hour: %s', (iso, expected) => {
    expect(isSheetsBackupTick(new Date(iso))).toBe(expected);
  });
});

describe('datesToBackUp', () => {
  test('lists every day after the last backup up to today', () => {
    expect(datesToBackUp('2026-11-27', '2026-11-30')).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
    ]);
  });

  test('has nothing to do when today is already backed up', () => {
    expect(datesToBackUp('2026-11-30', '2026-11-30')).toEqual([]);
  });

  test('catches up at most 7 days per run (Workers Free: 50 subrequests per run)', () => {
    const dates = datesToBackUp('2026-01-01', '2026-11-30');
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe('2026-01-02');
    expect(dates.at(-1)).toBe('2026-01-08');
  });
});

describe('row cells', () => {
  test('order rows follow the header of the Đơn tab', () => {
    const cells = orderCells(ORDER_ROW);
    expect(cells).toHaveLength(SHEET_TABS.orders.header.length);
    expect(cells.slice(0, 8)).toEqual([
      '2026-11-30',
      'CMAS2LQT',
      'Bảo',
      'bao@ticketbox.vn',
      'Gà rang gừng',
      1,
      49000,
      'Cá kho riềng',
    ]);
  });

  test('health rows give the size in MB and the share of the 500 MB free plan', () => {
    expect(healthCells('2026-11-30', 13 * MB)).toEqual(['2026-11-30', 13, 2.6]);
  });
});

describe('runSheetsBackup', () => {
  test('skips quietly when Google is not configured', async () => {
    const { repo, marks } = fakeRepo({});
    const { fetchImpl } = fakeGoogle();
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await runSheetsBackup({
      repo,
      env: env({ GOOGLE_SHEETS_SA_KEY: undefined }),
      now: BACKUP_TICK,
      fetchImpl,
    });

    expect(result).toEqual({ status: 'not_configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(marks).toEqual([]);
  });

  test('creates missing tabs, appends each kind, then marks the day as backed up', async () => {
    const { repo, marks, asked } = fakeRepo({
      orders: '2026-11-28',
      transactions: '2026-11-29',
      refunds: '2026-11-29',
      health: '2026-11-29',
    });
    const { fetchImpl, appended, createdTabs } = fakeGoogle();

    const result = await runSheetsBackup({ repo, env: env(), now: BACKUP_TICK, fetchImpl });

    expect(createdTabs).toEqual(['Giao dịch', 'Hoàn tiền', 'Tình trạng']);
    // Lỡ một đêm thì ghi bù: đơn của 29/11 và 30/11.
    expect(asked).toEqual(['orders:2026-11-29', 'orders:2026-11-30']);
    // Bỏ các lần ghi dòng tiêu đề của tab vừa tạo, chỉ xét dòng dữ liệu.
    const headerRows = new Set(
      Object.values(SHEET_TABS).map((tab) => JSON.stringify([tab.header])),
    );
    const dataAppends = appended.filter((a) => !headerRows.has(JSON.stringify(a.values)));
    expect(dataAppends.map((a) => [a.tab, a.values.length])).toEqual([
      ['Đơn', 1],
      ['Giao dịch', 1],
      ['Hoàn tiền', 1],
      ['Tình trạng', 1],
    ]);
    expect(dataAppends.find((a) => a.tab === 'Hoàn tiền')?.values[0]).toContain('****6789');
    expect(marks).toEqual([
      ['orders', '2026-11-30'],
      ['transactions', '2026-11-30'],
      ['refunds', '2026-11-30'],
      ['health', '2026-11-30'],
    ]);
    expect(result).toEqual({
      status: 'done',
      rows: { orders: 1, transactions: 1, refunds: 1, health: 1 },
    });
  });

  test('does nothing, not even a Google call, once yesterday is backed up', async () => {
    const today = '2026-11-30';
    const { repo, marks } = fakeRepo({
      orders: today,
      transactions: today,
      refunds: today,
      health: today,
    });
    const { fetchImpl, appended } = fakeGoogle();

    const result = await runSheetsBackup({ repo, env: env(), now: BACKUP_TICK, fetchImpl });

    expect(result).toEqual({ status: 'done', rows: {} });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(appended).toEqual([]);
    expect(marks).toEqual([]);
  });

  test('does not mark a day when Google refuses to write', async () => {
    const { repo, marks } = fakeRepo({ orders: '2026-11-29' });
    const { fetchImpl } = fakeGoogle();
    const failing = vi.fn<FetchLike>(async (url, init) =>
      url.includes(':append') ? new Response('quota', { status: 429 }) : fetchImpl(url, init),
    );

    await expect(
      runSheetsBackup({ repo, env: env(), now: BACKUP_TICK, fetchImpl: failing }),
    ).rejects.toThrow(/HTTP 429/);
    expect(marks).toEqual([]);
  });

  test('warns the admin when the database passes 400 MB', async () => {
    const { repo } = fakeRepo(
      { orders: '2026-11-30', transactions: '2026-11-30', refunds: '2026-11-30' },
      410 * MB,
    );
    const { fetchImpl } = fakeGoogle();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await runSheetsBackup({ repo, env: env(), now: BACKUP_TICK, fetchImpl });

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('410/500 MB'));
  });
});
