import { describe, expect, test } from 'vitest';
import {
  amountDue,
  isAwaitingPayment,
  paymentPhase,
  shouldWatchOrder,
  WATCH_GRACE_MS,
  type PaymentOrderState,
} from './payment-view';

const NOW = new Date('2026-11-30T01:40:00Z');

function order(overrides: Partial<PaymentOrderState>): PaymentOrderState {
  return {
    status: 'pending_payment',
    total: 124000,
    paidAmount: 0,
    paymentExpiresAt: '2026-11-30T01:51:00Z',
    ...overrides,
  };
}

describe('paymentPhase', () => {
  test('waits for money before the deadline', () => {
    expect(paymentPhase(order({}), NOW)).toBe('waiting');
  });

  test('shows an underpaid order while some money has arrived', () => {
    expect(paymentPhase(order({ paidAmount: 100000 }), NOW)).toBe('underpaid');
  });

  test('is expired once the deadline passes, even before the cron marks the order', () => {
    expect(paymentPhase(order({ paymentExpiresAt: '2026-11-30T01:40:00Z' }), NOW)).toBe('expired');
    expect(paymentPhase(order({ status: 'expired' }), NOW)).toBe('expired');
  });

  test('follows the paid and cancelled statuses whatever the clock says', () => {
    expect(paymentPhase(order({ status: 'paid', paidAmount: 124000 }), NOW)).toBe('paid');
    expect(
      paymentPhase(order({ status: 'paid', paymentExpiresAt: '2026-11-30T01:00:00Z' }), NOW),
    ).toBe('paid');
    expect(paymentPhase(order({ status: 'cancelled' }), NOW)).toBe('cancelled');
  });
});

describe('amountDue', () => {
  test('asks for what is still missing', () => {
    expect(amountDue({ total: 124000, paidAmount: 0 })).toBe(124000);
    expect(amountDue({ total: 124000, paidAmount: 100000 })).toBe(24000);
  });

  test('never asks for a negative amount after an overpayment', () => {
    expect(amountDue({ total: 124000, paidAmount: 130000 })).toBe(0);
  });
});

describe('shouldWatchOrder', () => {
  test('watches a pending order before its deadline', () => {
    expect(shouldWatchOrder(order({}), NOW)).toBe(true);
  });

  test('keeps watching a pending order for a while after the deadline (on-time transfer, late webhook)', () => {
    const justExpired = order({ paymentExpiresAt: '2026-11-30T01:35:00Z' });

    expect(paymentPhase(justExpired, NOW)).toBe('expired');
    expect(shouldWatchOrder(justExpired, NOW)).toBe(true);
  });

  test('stops once the grace period after the deadline is over', () => {
    const longExpired = new Date(Date.parse('2026-11-30T01:51:00Z') + WATCH_GRACE_MS);

    expect(shouldWatchOrder(order({}), longExpired)).toBe(false);
  });

  test.each(['paid', 'cancelled', 'expired'] as const)('stops for a %s order', (status) => {
    expect(shouldWatchOrder(order({ status }), NOW)).toBe(false);
  });
});

describe('isAwaitingPayment', () => {
  test.each([
    ['waiting', true],
    ['underpaid', true],
    ['expired', false],
    ['paid', false],
    ['cancelled', false],
  ] as const)('%s → %s', (phase, expected) => {
    expect(isAwaitingPayment(phase)).toBe(expected);
  });
});
