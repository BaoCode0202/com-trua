import { describe, expect, test } from 'vitest';
import { isAwaitingPayment, orderStatusView } from './order-status';

describe('orderStatusView', () => {
  test('has a Vietnamese label and a tone for every status', () => {
    expect(orderStatusView('pending_payment')).toEqual({
      label: 'Đang chờ thanh toán',
      tone: 'waiting',
    });
    expect(orderStatusView('paid')).toEqual({ label: 'Đã thanh toán', tone: 'done' });
    expect(orderStatusView('expired')).toEqual({ label: 'Hết hạn thanh toán', tone: 'expired' });
    expect(orderStatusView('cancelled')).toEqual({ label: 'Đã hủy', tone: 'cancelled' });
  });
});

describe('isAwaitingPayment', () => {
  const EXPIRES = '2026-11-30T02:00:00Z';

  test('is true for a pending order before its deadline', () => {
    expect(isAwaitingPayment('pending_payment', EXPIRES, new Date('2026-11-30T01:50:00Z'))).toBe(
      true,
    );
  });

  test('is false once the deadline passed, even before the cron expires the order', () => {
    expect(isAwaitingPayment('pending_payment', EXPIRES, new Date('2026-11-30T02:00:00Z'))).toBe(
      false,
    );
  });

  test('is false for any other status', () => {
    expect(isAwaitingPayment('paid', EXPIRES, new Date('2026-11-30T01:50:00Z'))).toBe(false);
  });
});
