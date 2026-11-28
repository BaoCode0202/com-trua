import { describe, expect, test } from 'vitest';
import { homePhase, itemStock, pickHomeMenu, type PublicMenu } from './home-menu';

// Thứ Hai 30/11/2026, 08:36 giờ VN.
const NOW = new Date('2026-11-30T01:36:00Z');

function menu(overrides: Partial<PublicMenu>): PublicMenu {
  return {
    id: 1,
    menuDate: '2026-11-30',
    status: 'published',
    closesAt: '2026-11-30T03:00:00Z',
    ...overrides,
  };
}

describe('pickHomeMenu', () => {
  test('picks the open menu that closes first', () => {
    const today = menu({ id: 1 });
    const tomorrow = menu({ id: 2, menuDate: '2026-12-01', closesAt: '2026-12-01T03:00:00Z' });

    expect(pickHomeMenu([tomorrow, today], NOW)).toBe(today);
  });

  test("shows tomorrow's menu once today's has closed", () => {
    const today = menu({ id: 1, closesAt: '2026-11-30T01:00:00Z' });
    const tomorrow = menu({ id: 2, menuDate: '2026-12-01', closesAt: '2026-12-01T03:00:00Z' });

    expect(pickHomeMenu([today, tomorrow], NOW)).toBe(tomorrow);
  });

  test("falls back to today's menu after its cutoff, to show it as closed", () => {
    const closedEarly = menu({ closesAt: '2026-11-30T01:00:00Z' });

    expect(pickHomeMenu([closedEarly], NOW)).toBe(closedEarly);
    expect(pickHomeMenu([menu({ status: 'closed' })], NOW)?.status).toBe('closed');
  });

  test('returns null when today has no menu and nothing is open', () => {
    const closedTomorrow = menu({ menuDate: '2026-12-01', status: 'closed' });

    expect(pickHomeMenu([], NOW)).toBeNull();
    expect(pickHomeMenu([closedTomorrow], NOW)).toBeNull();
  });
});

describe('homePhase', () => {
  test('is open before the cutoff of a published menu', () => {
    expect(homePhase({ isOpen: true }, menu({}), NOW)).toBe('open');
  });

  test('is closed after the cutoff, even if the cron has not closed the menu yet', () => {
    expect(homePhase({ isOpen: true }, menu({ closesAt: '2026-11-30T01:36:00Z' }), NOW)).toBe(
      'closed',
    );
    expect(homePhase({ isOpen: true }, menu({ status: 'closed' }), NOW)).toBe('closed');
  });

  test('is none without a menu', () => {
    expect(homePhase({ isOpen: true }, null, NOW)).toBe('none');
  });

  test('says the shop is closed before anything else', () => {
    expect(homePhase({ isOpen: false }, menu({}), NOW)).toBe('shop-closed');
  });
});

describe('itemStock', () => {
  test('has no limit when there is no quota', () => {
    expect(itemStock({ quota: null, taken: 40, isAvailable: true })).toEqual({
      remaining: null,
      isSoldOut: false,
      isLow: false,
    });
  });

  test('flags a dish with three or fewer portions left', () => {
    expect(itemStock({ quota: 6, taken: 3, isAvailable: true })).toEqual({
      remaining: 3,
      isSoldOut: false,
      isLow: true,
    });
    expect(itemStock({ quota: 6, taken: 2, isAvailable: true }).isLow).toBe(false);
  });

  test('is sold out when every portion is taken or the dish is switched off', () => {
    expect(itemStock({ quota: 5, taken: 5, isAvailable: true }).isSoldOut).toBe(true);
    expect(itemStock({ quota: null, taken: 0, isAvailable: false }).isSoldOut).toBe(true);
    expect(itemStock({ quota: 5, taken: 5, isAvailable: true }).isLow).toBe(false);
  });

  test('never reports a negative remainder', () => {
    expect(itemStock({ quota: 2, taken: 3, isAvailable: true }).remaining).toBe(0);
  });
});
