import { describe, expect, test } from 'vitest';
import type { MyOrder } from '@client/lib/orders/my-orders';
import {
  cancelledToast,
  emptyCopy,
  filterFromParam,
  hasLivePendingOrder,
  monthMeals,
  orderMeta,
  refundAccountView,
  refundCancelDescription,
  refundDestination,
  refundDialogTitle,
  serviceFeeNote,
  unpaidCancelDescription,
  withFilterParam,
} from './my-orders-view';

// Thứ Hai 30/11/2026, 09:40 giờ VN.
const NOW = new Date('2026-11-30T02:40:00Z');
const ACCOUNT = { bankBin: '970436', accountNo: '0123456789', accountName: 'NGUYEN VAN TRUNG' };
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

function order(overrides: Partial<MyOrder> = {}): MyOrder {
  return {
    id: 'o1',
    code: 'CMA7K2Q9',
    status: 'pending_payment',
    total: 124000,
    serviceFee: 0,
    paidAmount: 0,
    note: null,
    paymentExpiresAt: '2026-11-30T02:50:00Z', // 09:50
    createdAt: '2026-11-30T02:38:00Z', // 09:38
    menuId: 20,
    menuDate: '2026-11-30',
    menuClosesAt: '2026-11-30T03:00:00Z', // 10:00
    deliveredAt: null,
    lines: LINES,
    refunds: [],
    ...overrides,
  };
}

describe('filter in the URL', () => {
  test('reads known tabs and falls back to "Tất cả"', () => {
    expect(filterFromParam('active')).toBe('active');
    expect(filterFromParam('refund')).toBe('refund');
    expect(filterFromParam(null)).toBe('all');
    expect(filterFromParam('ALL')).toBe('all');
  });

  test('sets or drops `tab` and keeps the other params', () => {
    const params = new URLSearchParams('login=1&tab=refund');
    expect(withFilterParam(params, 'active').toString()).toBe('login=1&tab=active');
    expect(withFilterParam(params, 'all').toString()).toBe('login=1');
    expect(params.toString()).toBe('login=1&tab=refund');
  });
});

describe('orderMeta', () => {
  test('pending orders show when they were placed and when the tray closes', () => {
    expect(orderMeta(order(), NOW, '11:45')).toEqual({
      full: 'Đặt lúc 09:38 · chốt mâm 10:00',
      short: 'Đặt lúc 09:38',
    });
  });

  test('paid orders show the delivery time when it is set', () => {
    const paid = order({ status: 'paid', paidAmount: 124000 });
    expect(orderMeta(paid, NOW, '11:45')).toEqual({
      full: 'Đặt lúc 09:38 · cơm về 11:45',
      short: 'Cơm về 11:45',
    });
    expect(orderMeta(paid, NOW, null)).toEqual({ full: 'Đặt lúc 09:38', short: 'Đặt lúc 09:38' });
  });

  test('delivered, expired and cancelled orders', () => {
    const delivered = order({ status: 'paid', deliveredAt: '2026-11-30T04:52:00Z' });
    expect(orderMeta(delivered, NOW, '11:45').full).toBe('Cơm tới lúc 11:52');
    expect(orderMeta(order({ status: 'expired' }), NOW, null).short).toBe('Chưa thanh toán kịp');
    // Quá hạn mà cron chưa đổi trạng thái vẫn là "Hết hạn".
    const lapsed = order({ paymentExpiresAt: '2026-11-30T02:30:00Z' });
    expect(orderMeta(lapsed, NOW, null).full).toBe('Chưa thanh toán kịp');
    expect(orderMeta(order({ status: 'cancelled' }), NOW, null).full).toBe('Đặt lúc 09:38');
  });
});

describe('emptyCopy', () => {
  test('no order at all uses the mockup copy whatever the filter', () => {
    const first = { hand: 'Bát còn trống trơn,', title: 'Đặt mâm đầu tiên thôi!' };
    expect(emptyCopy('all', false)).toEqual(first);
    expect(emptyCopy('refund', false)).toEqual(first);
  });

  test('each filter has its own line when other orders exist', () => {
    expect(emptyCopy('active', true).hand).toBe('Không có đơn nào đang chờ,');
    expect(emptyCopy('refund', true).hand).toBe('Chưa hủy đơn nào,');
  });
});

describe('refund account copy', () => {
  test('shows the bank short name, masked number and holder', () => {
    expect(refundAccountView(ACCOUNT)).toEqual({
      bankName: 'Vietcombank',
      maskedNo: '•••• 6789',
      accountName: 'NGUYEN VAN TRUNG',
    });
    expect(refundDestination(ACCOUNT)).toBe('Vietcombank •••• 6789 · NGUYEN VAN TRUNG');
    expect(refundAccountView({ ...ACCOUNT, bankBin: '999999' }).bankName).toBe('999999');
  });

  test('cancel dialogs say how much comes back and where', () => {
    const paid = order({ status: 'paid', paidAmount: 126000, total: 126000, serviceFee: 2000 });
    expect(refundDialogTitle(124000)).toBe('Hủy đơn và nhận lại 124.000đ');
    expect(refundDialogTitle(0)).toBe('Hủy đơn và nhận lại tiền');
    expect(refundCancelDescription(paid, ACCOUNT)).toBe(
      'Bạn nhận lại 124.000đ, tiền về Vietcombank •••• 6789 · NGUYEN VAN TRUNG.',
    );
    expect(serviceFeeNote(paid)).toBe('Phí dịch vụ 2.000đ không được hoàn lại.');
    expect(serviceFeeNote(order())).toBeNull();
  });

  test('unpaid cancel copy matches ThongBao and covers a fee-only transfer', () => {
    expect(unpaidCancelDescription(order())).toBe(
      'Đơn chưa thanh toán. Hủy xong, 3 suất sẽ được trả lại mâm cho mọi người.',
    );
    expect(unpaidCancelDescription(order({ paidAmount: 2000 }))).toContain('chỉ đủ phí dịch vụ');
  });
});

describe('cancelledToast', () => {
  test('mentions the refund only when money comes back', () => {
    expect(cancelledToast(order())).toEqual({ title: 'Đã hủy đơn CMA7K2Q9' });
    expect(cancelledToast(order({ status: 'paid', paidAmount: 124000 }))).toEqual({
      title: 'Đã hủy đơn CMA7K2Q9',
      description: '124.000đ tiền hoàn sẽ về tài khoản của bạn.',
    });
  });
});

describe('month card and clock', () => {
  test('counts paid days of the current month only', () => {
    const orders = [
      order({ id: 'a', status: 'paid', menuDate: '2026-11-30' }),
      order({ id: 'b', status: 'paid', menuDate: '2026-11-30' }),
      order({ id: 'c', status: 'paid', menuDate: '2026-11-27' }),
      order({ id: 'd', status: 'cancelled', menuDate: '2026-11-26' }),
      order({ id: 'e', status: 'paid', menuDate: '2026-10-30' }),
    ];
    expect(monthMeals(orders, NOW)).toBe(2);
    expect(monthMeals([], NOW)).toBe(0);
  });

  test('ticks every second only while a pending order is still payable', () => {
    expect(hasLivePendingOrder([order()], NOW)).toBe(true);
    expect(hasLivePendingOrder([order({ paymentExpiresAt: '2026-11-30T02:39:00Z' })], NOW)).toBe(
      false,
    );
    expect(hasLivePendingOrder([order({ status: 'paid' })], NOW)).toBe(false);
  });
});
