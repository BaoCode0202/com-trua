import { describe, expect, test } from 'vitest';
import {
  canCancel,
  cancelFlow,
  canContinuePayment,
  canReorder,
  dayLabel,
  displayStatus,
  groupByDay,
  matchesFilter,
  monthTotal,
  pendingRefundTotal,
  refundChip,
  refundChipLabel,
  refundOnCancel,
  type MyOrder,
} from './my-orders';

// Thứ Hai 30/11/2026, 08:36 giờ VN.
const NOW = new Date('2026-11-30T01:36:00Z');
const money = (amount: number) => `${amount}đ`;

function order(overrides: Partial<MyOrder> = {}): MyOrder {
  return {
    id: 'o1',
    code: 'CMA7K2Q9',
    status: 'pending_payment',
    total: 124000,
    serviceFee: 0,
    paidAmount: 0,
    note: null,
    paymentExpiresAt: '2026-11-30T01:51:00Z',
    createdAt: '2026-11-30T01:36:00Z',
    menuId: 20,
    menuDate: '2026-11-30',
    menuClosesAt: '2026-11-30T03:00:00Z',
    deliveredAt: null,
    lines: [],
    refunds: [],
    ...overrides,
  };
}

describe('displayStatus', () => {
  test('maps database statuses to the chips of the mockup', () => {
    expect(displayStatus(order(), NOW)).toBe('pending');
    expect(displayStatus(order({ status: 'paid' }), NOW)).toBe('paid');
    expect(displayStatus(order({ status: 'paid', deliveredAt: '2026-11-30T05:00:00Z' }), NOW)).toBe(
      'delivered',
    );
    expect(displayStatus(order({ status: 'cancelled' }), NOW)).toBe('cancelled');
    expect(displayStatus(order({ status: 'expired' }), NOW)).toBe('expired');
  });

  test('shows a pending order past its deadline as expired before the cron runs', () => {
    expect(displayStatus(order({ paymentExpiresAt: '2026-11-30T01:30:00Z' }), NOW)).toBe('expired');
  });
});

describe('refundChip', () => {
  test('has no chip without refunds', () => {
    expect(refundChip([])).toBeNull();
  });

  test('waits while any refund is pending, summing the pending ones', () => {
    const chip = refundChip([
      { amount: 42000, status: 'pending', doneAt: null },
      { amount: 1000, status: 'done', doneAt: '2026-11-27T05:00:00Z' },
    ]);

    expect(chip).toEqual({ kind: 'pending', amount: 42000, doneOn: null });
    expect(refundChipLabel(chip!, money)).toBe('Đang chờ hoàn 42000đ');
  });

  test('shows the total refunded and the day of the last refund (Vietnam time)', () => {
    const chip = refundChip([{ amount: 40000, status: 'done', doneAt: '2026-11-26T18:00:00Z' }]);

    expect(refundChipLabel(chip!, money)).toBe('Đã hoàn 40000đ · 27/11');
  });
});

describe('order actions', () => {
  test('cancels a pending or paid order before the cutoff only', () => {
    expect(canCancel(order(), NOW)).toBe(true);
    expect(canCancel(order({ status: 'paid' }), NOW)).toBe(true);
    expect(canCancel(order({ menuClosesAt: '2026-11-30T01:00:00Z' }), NOW)).toBe(false);
    expect(canCancel(order({ status: 'cancelled' }), NOW)).toBe(false);
    expect(canCancel(order({ paymentExpiresAt: '2026-11-30T01:00:00Z' }), NOW)).toBe(false);
  });

  test('continues paying a pending order still within its deadline', () => {
    expect(canContinuePayment(order(), NOW)).toBe(true);
    expect(canContinuePayment(order({ paymentExpiresAt: '2026-11-30T01:00:00Z' }), NOW)).toBe(
      false,
    );
    expect(canContinuePayment(order({ status: 'paid' }), NOW)).toBe(false);
  });

  test('reorders an expired or cancelled order while its menu is still open', () => {
    expect(canReorder(order({ status: 'expired' }), NOW)).toBe(true);
    expect(canReorder(order({ status: 'cancelled' }), NOW)).toBe(true);
    expect(
      canReorder(order({ status: 'cancelled', menuClosesAt: '2026-11-30T01:00:00Z' }), NOW),
    ).toBe(false);
    expect(canReorder(order({ status: 'paid' }), NOW)).toBe(false);
  });
});

describe('refundOnCancel and cancelFlow', () => {
  test('refunds what was paid for the order minus the service fee, never below zero', () => {
    expect(refundOnCancel({ paidAmount: 126000, total: 126000, serviceFee: 2000 })).toBe(124000);
    expect(refundOnCancel({ paidAmount: 130000, total: 126000, serviceFee: 2000 })).toBe(124000);
    expect(refundOnCancel({ paidAmount: 1500, total: 126000, serviceFee: 2000 })).toBe(0);
    expect(refundOnCancel({ paidAmount: 0, total: 126000, serviceFee: 0 })).toBe(0);
  });

  test('asks for a refund account only when money must go back', () => {
    expect(cancelFlow(order(), false)).toBe('unpaid');
    expect(cancelFlow(order({ status: 'paid', paidAmount: 124000 }), false)).toBe('needs-account');
    expect(cancelFlow(order({ status: 'paid', paidAmount: 124000 }), true)).toBe('has-account');
  });
});

describe('matchesFilter', () => {
  test('keeps pending and paid orders under "Đang xử lý"', () => {
    expect(matchesFilter(order(), 'active', NOW)).toBe(true);
    expect(matchesFilter(order({ status: 'paid' }), 'active', NOW)).toBe(true);
    expect(
      matchesFilter(order({ status: 'paid', deliveredAt: '2026-11-30T05:00:00Z' }), 'active', NOW),
    ).toBe(false);
  });

  test('keeps cancelled, expired and refunded orders under "Hủy & hoàn tiền"', () => {
    expect(matchesFilter(order({ status: 'cancelled' }), 'refund', NOW)).toBe(true);
    expect(matchesFilter(order({ status: 'expired' }), 'refund', NOW)).toBe(true);
    const overpaid = order({
      status: 'paid',
      refunds: [{ amount: 6000, status: 'pending', doneAt: null }],
    });
    expect(matchesFilter(overpaid, 'refund', NOW)).toBe(true);
    expect(matchesFilter(order({ status: 'paid' }), 'refund', NOW)).toBe(false);
  });
});

describe('dayLabel and groupByDay', () => {
  test('labels today, yesterday and older days like the mockup', () => {
    expect(dayLabel('2026-11-30', NOW)).toBe('Hôm nay · Thứ Hai 30/11');
    expect(dayLabel('2026-11-29', NOW)).toBe('Hôm qua · Chủ nhật 29/11');
    expect(dayLabel('2026-11-27', NOW)).toBe('Thứ Sáu · 27/11');
  });

  test('groups by menu day, newest day first and newest order first', () => {
    const days = groupByDay(
      [
        order({ id: 'a', menuDate: '2026-11-27', createdAt: '2026-11-27T01:00:00Z' }),
        order({ id: 'b', menuDate: '2026-11-30', createdAt: '2026-11-30T01:00:00Z' }),
        order({ id: 'c', menuDate: '2026-11-30', createdAt: '2026-11-30T02:00:00Z' }),
      ],
      NOW,
    );

    expect(days.map((day) => [day.menuDate, day.orders.map((o) => o.id)])).toEqual([
      ['2026-11-30', ['c', 'b']],
      ['2026-11-27', ['a']],
    ]);
  });
});

describe('monthTotal', () => {
  test('adds up paid orders of this month only', () => {
    const result = monthTotal(
      [
        order({ status: 'paid', total: 124000 }),
        order({ status: 'paid', total: 45000, menuDate: '2026-11-02' }),
        order({ status: 'cancelled', total: 80000 }),
        order({ status: 'paid', total: 50000, menuDate: '2026-10-31' }),
      ],
      NOW,
    );

    expect(result).toEqual({ month: 11, total: 169000 });
  });
});

describe('pendingRefundTotal', () => {
  test('adds up refunds still waiting, across orders', () => {
    expect(
      pendingRefundTotal([
        order({ refunds: [{ amount: 4000, status: 'pending', doneAt: null }] }),
        order({
          refunds: [
            { amount: 42000, status: 'pending', doneAt: null },
            { amount: 40000, status: 'done', doneAt: '2026-11-27T05:00:00Z' },
          ],
        }),
      ]),
    ).toBe(46000);
    expect(pendingRefundTotal([order()])).toBe(0);
  });
});
