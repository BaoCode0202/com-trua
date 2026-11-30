import { describe, expect, test } from 'vitest';
import {
  accountFromColumns,
  assignResultMessage,
  boardStats,
  canAdminCancel,
  deliveryOrders,
  deliveryState,
  dishSummary,
  hasSimulatedPayment,
  isSimulatedSepayId,
  openPendingCount,
  refundQrUrl,
  refundTarget,
  refundTransferContent,
  shopMessage,
  simulatedPaidCount,
  type BoardOrder,
  type PendingRefund,
} from './orders-board';

const NOW = new Date('2026-11-30T02:40:00Z');
const ACCOUNT = { bankBin: '970436', accountNo: '0123456789', accountName: 'NGUYEN VAN TRUNG' };

function order(overrides: Partial<BoardOrder> = {}): BoardOrder {
  return {
    id: 'o1',
    code: 'CMA7K2Q9',
    status: 'paid',
    total: 124000,
    paidAmount: 124000,
    note: null,
    createdAt: '2026-11-30T02:10:00Z',
    paymentExpiresAt: '2026-11-30T02:25:00Z',
    customerName: 'Trung',
    lines: [line(1, 1, 'Thịt rang cháy cạnh', 1, 40000), line(2, 3, 'Gà rang gừng', 2, 42000)],
    isSimulated: false,
    ...overrides,
  };
}

function line(
  id: number,
  menuItemId: number,
  dishName: string,
  qty: number,
  unitPrice: number,
  swappedFrom: string | null = null,
): BoardOrder['lines'][number] {
  return { id, menuItemId, dishName, qty, unitPrice, swappedFrom, swapNote: null };
}

function refund(overrides: Partial<PendingRefund> = {}): PendingRefund {
  return {
    id: 7,
    amount: 42000,
    reason: 'user_cancel',
    note: null,
    createdAt: '2026-11-30T02:30:00Z',
    orderCode: 'CMJ8N2VA',
    sepayId: null,
    customerName: 'Lan',
    snapshotAccount: null,
    profileAccount: null,
    isSimulated: false,
    ...overrides,
  };
}

describe('dishSummary and shopMessage', () => {
  test('sums a dish that appears on two lines after a swap (different prices)', () => {
    const summary = dishSummary([
      order({
        lines: [
          line(1, 3, 'Gà rang gừng', 1, 42000),
          line(2, 3, 'Gà rang gừng', 2, 45000, 'Cá kho riềng'),
        ],
      }),
    ]);
    expect(summary).toEqual([{ menuItemId: 3, dishName: 'Gà rang gừng', qty: 3, total: 132000 }]);
    expect(shopMessage('2026-11-30', summary)).toContain('- Gà rang gừng x3');
  });

  test('adds up portions and money per dish over paid orders only', () => {
    const summary = dishSummary([
      order(),
      order({
        id: 'o2',
        lines: [line(3, 3, 'Gà rang gừng', 1, 42000)],
      }),
      order({ id: 'o3', status: 'pending_payment' }),
      order({ id: 'o4', status: 'cancelled' }),
      order({ id: 'o5', isSimulated: true }),
    ]);

    expect(summary).toEqual([
      { menuItemId: 3, dishName: 'Gà rang gừng', qty: 3, total: 126000 },
      { menuItemId: 1, dishName: 'Thịt rang cháy cạnh', qty: 1, total: 40000 },
    ]);
  });

  test('writes the message to send to the shop', () => {
    const summary = dishSummary([order()]);

    expect(shopMessage('2026-11-30', summary)).toBe(
      [
        'Cơm trưa thứ Hai 30/11:',
        '- Gà rang gừng x2',
        '- Thịt rang cháy cạnh x1',
        'Tổng: 3 suất',
      ].join('\n'),
    );
  });
});

describe('boardStats and counts', () => {
  const orders = [
    order(),
    order({ id: 'o2', status: 'pending_payment', paymentExpiresAt: '2026-11-30T02:50:00Z' }),
    order({ id: 'o3', status: 'pending_payment', paymentExpiresAt: '2026-11-30T02:30:00Z' }),
    order({ id: 'o4', isSimulated: true }),
  ];

  test('counts paid orders, their portions and money, leaving simulated money out', () => {
    expect(boardStats(orders)).toEqual({ paidOrders: 1, portions: 3, received: 124000 });
    expect(simulatedPaidCount(orders)).toBe(1);
  });

  test('counts the pending orders that may still be paid', () => {
    expect(openPendingCount(orders, NOW)).toBe(1);
  });
});

describe('deliveryOrders', () => {
  test('lists paid orders and pending ones still within their deadline, by name', () => {
    const rows = deliveryOrders(
      [
        order({ id: 'b', customerName: 'Minh' }),
        order({ id: 'a', customerName: 'Lan' }),
        order({
          id: 'p',
          status: 'pending_payment',
          paymentExpiresAt: '2026-11-30T02:50:00Z',
          customerName: 'Hà',
        }),
        order({ id: 'x', status: 'pending_payment', paymentExpiresAt: '2026-11-30T02:30:00Z' }),
        order({ id: 'c', status: 'cancelled' }),
      ],
      NOW,
    );

    expect(rows.map((row) => row.id)).toEqual(['p', 'a', 'b']);
  });

  test('lets the admin cancel pending and paid orders only', () => {
    expect(canAdminCancel({ status: 'paid' })).toBe(true);
    expect(canAdminCancel({ status: 'pending_payment' })).toBe(true);
    expect(canAdminCancel({ status: 'cancelled' })).toBe(false);
    expect(canAdminCancel({ status: 'expired' })).toBe(false);
  });
});

describe('refund target and QR', () => {
  test('prefers the account captured with the refund', () => {
    expect(
      refundTarget(
        refund({ snapshotAccount: ACCOUNT, profileAccount: { ...ACCOUNT, accountNo: '999999' } }),
      ),
    ).toEqual({
      account: ACCOUNT,
      source: 'snapshot',
    });
  });

  test('falls back to the account saved in the profile now', () => {
    expect(refundTarget(refund({ profileAccount: ACCOUNT }))?.source).toBe('profile');
  });

  test('has no target and no QR without any account', () => {
    expect(refundTarget(refund())).toBeNull();
    expect(refundQrUrl(refund())).toBeNull();
  });

  test('never builds a QR to pay back simulated money', () => {
    expect(refundQrUrl(refund({ snapshotAccount: ACCOUNT, isSimulated: true }))).toBeNull();
  });

  test('builds the VietQR refund with "HOAN <code>"', () => {
    const url = new URL(refundQrUrl(refund({ snapshotAccount: ACCOUNT }))!);

    expect(url.pathname).toBe('/image/970436-0123456789-compact2.png');
    expect(url.searchParams.get('amount')).toBe('42000');
    expect(url.searchParams.get('addInfo')).toBe('HOAN CMJ8N2VA');
  });

  test('uses the transaction id when there is no order (manual refund)', () => {
    expect(refundTransferContent({ orderCode: null, sepayId: 92704, id: 1 })).toBe('HOAN GD92704');
    expect(refundTransferContent({ orderCode: null, sepayId: null, id: 12 })).toBe('HOAN 12');
  });
});

describe('simulated money', () => {
  test('flags the negative ids of simulated transactions', () => {
    expect(isSimulatedSepayId(-1764466560123)).toBe(true);
    expect(isSimulatedSepayId(92704)).toBe(false);
    expect(isSimulatedSepayId(null)).toBe(false);
  });

  test('flags an order as soon as one of its payments is simulated', () => {
    expect(hasSimulatedPayment([92704, -1764466560123])).toBe(true);
    expect(hasSimulatedPayment([92704])).toBe(false);
    expect(hasSimulatedPayment([])).toBe(false);
  });
});

describe('accountFromColumns', () => {
  test('needs all three columns', () => {
    expect(accountFromColumns('970436', '0123456789', 'NGUYEN VAN TRUNG')).toEqual(ACCOUNT);
    expect(accountFromColumns('970436', null, 'NGUYEN VAN TRUNG')).toBeNull();
    expect(accountFromColumns(null, null, null)).toBeNull();
  });
});

describe('deliveryState', () => {
  const menu = {
    menuDate: '2026-11-30',
    status: 'published' as const,
    closesAt: '2026-11-30T03:00:00Z',
    deliveredAt: null,
  };

  test('only offers the button on the menu of today (VN time)', () => {
    // 2026-11-30T17:30Z đã là 00:30 ngày 01/12 ở Việt Nam.
    expect(deliveryState(menu, new Date('2026-11-30T17:30:00Z'))).toBe('not_today');
    expect(deliveryState(menu, new Date('2026-11-29T05:00:00Z'))).toBe('not_today');
    expect(
      deliveryState(
        { ...menu, deliveredAt: '2026-11-30T04:50:00Z' },
        new Date('2026-12-01T05:00:00Z'),
      ),
    ).toBe('delivered');
  });

  test('waits for the closing time, even when the cron has not closed the menu yet', () => {
    expect(deliveryState(menu, new Date('2026-11-30T02:59:00Z'))).toBe('not_closed');
    expect(deliveryState(menu, new Date('2026-11-30T03:00:00Z'))).toBe('ready');
    // Chốt sớm đặt closes_at = now() (close_menu_early) nên menu đã chốt luôn bấm được.
    expect(
      deliveryState(
        { ...menu, status: 'closed', closesAt: '2026-11-30T02:30:00Z' },
        new Date('2026-11-30T02:31:00Z'),
      ),
    ).toBe('ready');
  });

  test('never lets a draft menu or an already delivered one be announced', () => {
    const late = new Date('2026-11-30T05:00:00Z');
    expect(deliveryState({ ...menu, status: 'draft' }, late)).toBe('not_closed');
    expect(deliveryState({ ...menu, deliveredAt: '2026-11-30T04:50:00Z' }, late)).toBe('delivered');
  });
});

describe('assignResultMessage', () => {
  test('says what happened to the order', () => {
    expect(assignResultMessage('matched', 'CMA7K2Q9')).toBe(
      'Đã gán vào đơn CMA7K2Q9: đã đủ tiền, đơn chuyển sang Đã thanh toán.',
    );
    expect(assignResultMessage('late_payment', 'CMA7K2Q9')).toContain('Cần hoàn tiền');
  });
});
