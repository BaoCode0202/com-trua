import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SummaryOrder } from '@shared/shop-summary';
import { CRON_ENV, createFakeCronRepo, discordMessages } from '../test/fake-cron-repo';
import {
  announceClosedMenus,
  announceNewRefunds,
  closeDueMenus,
  REFUNDS_PER_RUN,
  remindClosing,
} from './cron-jobs';

const PUBLIC = 'https://discord.example/api/webhooks/1/public';
const ADMIN = 'https://discord.example/api/webhooks/2/admin';
/** 10:00 giờ VN, thứ Hai 30/11. */
const NOW = new Date('2026-11-30T03:00:00Z');
const TODAY_MENU = { id: 5, menuDate: '2026-11-30' };

const REAL_ORDER: SummaryOrder = {
  status: 'paid',
  isSimulated: false,
  lines: [
    { menuItemId: 3, dishName: 'Gà rang gừng', qty: 2, unitPrice: 42000 },
    { menuItemId: 1, dishName: 'Thịt rang cháy cạnh', qty: 1, unitPrice: 40000 },
  ],
};
const SIMULATED_ORDER: SummaryOrder = { ...REAL_ORDER, isSimulated: true };
const NEW_REFUNDS = [
  {
    id: 1,
    amount: 124000,
    reason: 'user_cancel' as const,
    orderCode: 'CMA7K2Q9',
    customerName: 'Lan Nguyễn',
    isSimulated: false,
  },
  {
    id: 2,
    amount: 50000,
    reason: 'manual' as const,
    orderCode: null,
    customerName: null,
    isSimulated: true,
  },
];

let fetchMock: ReturnType<typeof vi.fn>;

function discordAnswers(status: number) {
  fetchMock.mockImplementation(async () => new Response(null, { status }));
}

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('closeDueMenus', () => {
  test('only closes the menus; announcing is a separate step', async () => {
    const repo = createFakeCronRepo({ closeDueMenus: vi.fn(async () => [TODAY_MENU]) });

    expect(await closeDueMenus({ repo, env: CRON_ENV, now: NOW })).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('announceClosedMenus', () => {
  test("sends today's shop summary to the admins, then the portions to everyone", async () => {
    // Arrange
    const repo = createFakeCronRepo({
      claimClosingAnnouncements: vi.fn(async () => [TODAY_MENU]),
      paidOrdersOfMenu: vi.fn(async () => [REAL_ORDER, SIMULATED_ORDER]),
    });

    // Act
    const announced = await announceClosedMenus({ repo, env: CRON_ENV, now: NOW });

    // Assert
    expect(announced).toBe(1);
    expect(repo.paidOrdersOfMenu).toHaveBeenCalledWith(5);
    const [summary] = discordMessages(fetchMock, ADMIN);
    expect(summary).toContain('Gửi quán · thứ Hai 30/11');
    expect(summary).toContain('- Gà rang gừng x2');
    expect(summary).toContain('Tổng: 3 suất');
    expect(summary).toContain('Không tính 1 đơn trả bằng tiền giả lập');
    expect(discordMessages(fetchMock, PUBLIC)).toEqual([
      '🔒 Đã chốt mâm hôm nay: 3 suất. Cơm về lúc 12:00 nhé!',
    ]);
    expect(repo.releaseClaims).not.toHaveBeenCalled();
  });

  test('tells only the admins when nobody paid', async () => {
    const repo = createFakeCronRepo({
      claimClosingAnnouncements: vi.fn(async () => [TODAY_MENU]),
    });

    await announceClosedMenus({ repo, env: CRON_ENV, now: NOW });

    expect(discordMessages(fetchMock, PUBLIC)).toEqual([]);
    expect(discordMessages(fetchMock, ADMIN)[0]).toContain('chưa có suất nào đã trả');
  });

  test('claims nothing until the admin webhook is set, so the summary is not lost', async () => {
    const repo = createFakeCronRepo();

    await announceClosedMenus({
      repo,
      env: { ...CRON_ENV, DISCORD_WEBHOOK_ADMIN: '' },
      now: NOW,
    });

    expect(repo.claimClosingAnnouncements).not.toHaveBeenCalled();
  });

  test('gives the menu back when Discord refuses the summary, and skips the public message', async () => {
    discordAnswers(500);
    const repo = createFakeCronRepo({
      claimClosingAnnouncements: vi.fn(async () => [TODAY_MENU]),
      paidOrdersOfMenu: vi.fn(async () => [REAL_ORDER]),
    });

    const announced = await announceClosedMenus({ repo, env: CRON_ENV, now: NOW });

    expect(announced).toBe(0);
    expect(repo.releaseClaims).toHaveBeenCalledWith('closing', [5]);
    expect(discordMessages(fetchMock, PUBLIC)).toEqual([]);
  });

  test('gives the menu back and fails the step when the orders cannot be read', async () => {
    const repo = createFakeCronRepo({
      claimClosingAnnouncements: vi.fn(async () => [TODAY_MENU]),
      paidOrdersOfMenu: vi.fn(async () => {
        throw new Error('Cron: đọc đơn đã trả lỗi: timeout');
      }),
    });

    await expect(announceClosedMenus({ repo, env: CRON_ENV, now: NOW })).rejects.toThrow('timeout');
    expect(repo.releaseClaims).toHaveBeenCalledWith('closing', [5]);
  });

  test('still announces without the delivery time when Settings cannot be read', async () => {
    const repo = createFakeCronRepo({
      claimClosingAnnouncements: vi.fn(async () => [TODAY_MENU]),
      paidOrdersOfMenu: vi.fn(async () => [REAL_ORDER]),
      readSettings: vi.fn(async () => {
        throw new Error('Cron: đọc Cài đặt lỗi: timeout');
      }),
    });

    await announceClosedMenus({ repo, env: CRON_ENV, now: NOW });

    expect(discordMessages(fetchMock, PUBLIC)).toEqual([
      '🔒 Đã chốt mâm hôm nay: 3 suất. Cơm tới sẽ báo cả nhà nhé!',
    ]);
  });
});

describe('remindClosing', () => {
  const reminder = { id: 5, closesAt: '2026-11-30T03:15:00Z' };

  test('says how many minutes are left before the cutoff', async () => {
    const repo = createFakeCronRepo({ claimClosingReminders: vi.fn(async () => [reminder]) });

    await remindClosing({ repo, env: CRON_ENV, now: NOW });

    expect(discordMessages(fetchMock, PUBLIC)).toEqual([
      '⏰ Còn 15 phút là chốt mâm! Ai chưa đặt thì nhanh tay nha 👉 https://app.example',
    ]);
  });

  test('claims nothing without the public webhook', async () => {
    const repo = createFakeCronRepo();

    await remindClosing({ repo, env: { ...CRON_ENV, DISCORD_WEBHOOK_PUBLIC: ' ' }, now: NOW });

    expect(repo.claimClosingReminders).not.toHaveBeenCalled();
  });

  test('gives the reminder back when Discord is down', async () => {
    discordAnswers(503);
    const repo = createFakeCronRepo({ claimClosingReminders: vi.fn(async () => [reminder]) });

    expect(await remindClosing({ repo, env: CRON_ENV, now: NOW })).toBe(0);
    expect(repo.releaseClaims).toHaveBeenCalledWith('reminder', [5]);
  });
});

describe('announceNewRefunds', () => {
  test('sends nothing when there is no new refund', async () => {
    const repo = createFakeCronRepo();

    expect(await announceNewRefunds({ repo, env: CRON_ENV, now: NOW })).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('groups the new refunds into one admin message', async () => {
    const repo = createFakeCronRepo({ claimNewRefunds: vi.fn(async () => NEW_REFUNDS) });

    const count = await announceNewRefunds({ repo, env: CRON_ENV, now: NOW });

    expect(count).toBe(2);
    expect(repo.claimNewRefunds).toHaveBeenCalledWith(REFUNDS_PER_RUN);
    const messages = discordMessages(fetchMock, ADMIN);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(
      '↩️ Cần hoàn 124.000đ cho Lan Nguyễn (lý do: Người đặt hủy đơn · đơn CMA7K2Q9)',
    );
    expect(messages[0]).toContain('giả lập, không chuyển tiền thật');
  });

  test('gives the refunds back when Discord is down', async () => {
    discordAnswers(500);
    const repo = createFakeCronRepo({ claimNewRefunds: vi.fn(async () => NEW_REFUNDS) });

    expect(await announceNewRefunds({ repo, env: CRON_ENV, now: NOW })).toBe(0);
    expect(repo.releaseClaims).toHaveBeenCalledWith('refund', [1, 2]);
  });

  test('claims nothing without the admin webhook', async () => {
    const repo = createFakeCronRepo();

    await announceNewRefunds({ repo, env: { ...CRON_ENV, DISCORD_WEBHOOK_ADMIN: '' }, now: NOW });

    expect(repo.claimNewRefunds).not.toHaveBeenCalled();
  });
});
