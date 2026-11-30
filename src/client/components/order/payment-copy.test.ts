import { describe, expect, test } from 'vitest';
import {
  canCancelOrder,
  canReorder,
  deadlineCaption,
  deadlineProgress,
  journeySteps,
  linesSummary,
  orderHeadline,
  successIntro,
  underpaidTitle,
} from './payment-copy';

const CLOSES_AT = '2026-11-30T03:00:00Z'; // 10:00 giờ VN
const EXPIRES_AT = '2026-11-30T01:51:00Z'; // 08:51 giờ VN
const NOW = new Date('2026-11-30T01:40:00Z'); // 08:40 giờ VN
const LINES = [
  {
    id: 1,
    menuItemId: 1,
    dishName: 'Thịt rang cháy cạnh',
    qty: 1,
    unitPrice: 40000,
    swappedFrom: null,
    swapNote: null,
  },
  {
    id: 2,
    menuItemId: 2,
    dishName: 'Gà rang gừng',
    qty: 2,
    unitPrice: 42000,
    swappedFrom: null,
    swapNote: null,
  },
];

describe('orderHeadline and linesSummary', () => {
  test('describe the order like the mockup', () => {
    expect(orderHeadline({ code: 'CMA7K2Q9', total: 124000, lines: LINES })).toBe(
      'Đơn CMA7K2Q9 · 3 suất · 124.000đ',
    );
    expect(linesSummary(LINES)).toBe('Thịt rang cháy cạnh x1, Gà rang gừng x2');
    expect(linesSummary([{ dishName: 'Gà rang gừng', qty: 2, swappedFrom: 'Cá kho riềng' }])).toBe(
      'Gà rang gừng x2 (đổi từ Cá kho riềng)',
    );
  });
});

describe('underpaidTitle', () => {
  test('says what arrived and what is missing', () => {
    expect(underpaidTitle(100000, 24000)).toBe('Mới nhận 100.000đ, còn thiếu 24.000đ');
  });
});

describe('deadlineCaption', () => {
  test('names both the QR deadline and the cutoff when they differ', () => {
    expect(deadlineCaption(EXPIRES_AT, CLOSES_AT)).toBe(
      'Mã dùng được tới 08:51, muộn nhất là giờ chốt 10:00.',
    );
  });

  test('says only the cutoff when the deadline is the cutoff', () => {
    expect(deadlineCaption(CLOSES_AT, CLOSES_AT)).toBe('Mã dùng được tới giờ chốt 10:00.');
  });
});

describe('deadlineProgress', () => {
  test('is the share of the payment window still left', () => {
    expect(deadlineProgress(EXPIRES_AT, NOW)).toEqual({
      percent: 73,
      secondsLeft: 660,
      secondsTotal: 900,
    });
  });

  test('stays within 0–100', () => {
    expect(deadlineProgress(EXPIRES_AT, new Date('2026-11-30T02:00:00Z')).percent).toBe(0);
    expect(deadlineProgress(EXPIRES_AT, new Date('2026-11-30T01:00:00Z')).percent).toBe(100);
  });
});

describe('canCancelOrder', () => {
  const order = { paidAmount: 0, menuClosesAt: CLOSES_AT };

  test('allows cancelling an unpaid order before the cutoff', () => {
    expect(canCancelOrder(order, 'waiting', NOW)).toBe(true);
  });

  test('refuses once money arrived, after the cutoff, or when not waiting', () => {
    expect(canCancelOrder({ ...order, paidAmount: 1000 }, 'underpaid', NOW)).toBe(false);
    expect(canCancelOrder(order, 'waiting', new Date(CLOSES_AT))).toBe(false);
    expect(canCancelOrder(order, 'expired', NOW)).toBe(false);
  });
});

describe('canReorder', () => {
  test('offers a reorder for an expired order while the menu is open', () => {
    expect(canReorder({ menuClosesAt: CLOSES_AT }, 'expired', NOW)).toBe(true);
    expect(canReorder({ menuClosesAt: CLOSES_AT }, 'expired', new Date(CLOSES_AT))).toBe(false);
    expect(canReorder({ menuClosesAt: CLOSES_AT }, 'waiting', NOW)).toBe(false);
  });
});

describe('journeySteps', () => {
  test('before the cutoff: two steps done, cutoff next', () => {
    expect(journeySteps({ menuClosesAt: CLOSES_AT }, '11:45', NOW)).toEqual([
      { label: 'Đặt món', detail: 'xong', state: 'done' },
      { label: 'Thanh toán', detail: 'xong', state: 'done' },
      { label: 'Chốt mâm', detail: '10:00 · sắp tới', state: 'next' },
      { label: 'Cơm tới văn phòng', detail: '11:45', state: 'later' },
    ]);
  });

  test('after the cutoff: the delivery is next; unknown delivery time points to Discord', () => {
    const steps = journeySteps({ menuClosesAt: CLOSES_AT }, null, new Date('2026-11-30T03:05:00Z'));

    expect(steps[2]).toEqual({ label: 'Chốt mâm', detail: '10:00 · xong', state: 'done' });
    expect(steps[3]).toEqual({
      label: 'Cơm tới văn phòng',
      detail: 'báo trên #com-trua',
      state: 'next',
    });
  });
});

describe('successIntro', () => {
  test('mentions the delivery time when it is set', () => {
    expect(successIntro('11:45')).toBe(
      'Cơm về tận văn phòng lúc 11:45, tới nơi sẽ báo trên kênh #com-trua.',
    );
    expect(successIntro(null)).toBe('Cơm tới văn phòng sẽ báo trên kênh #com-trua nhé.');
  });
});
