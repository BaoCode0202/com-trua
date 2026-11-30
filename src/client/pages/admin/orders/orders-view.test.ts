import { describe, expect, test } from 'vitest';
import type {
  OrderLookup,
  PendingRefund,
  SuspectTransaction,
} from '@client/lib/admin/orders-board';
import { ApiError } from '@client/lib/api';
import {
  acceptSuspectToast,
  accountLine,
  adminCancelDescription,
  adminRefundAmount,
  assignOrderSummary,
  assignToastKind,
  assignWarning,
  deliveryHint,
  formatSepayTime,
  formatVnDateTime,
  isTerminalError,
  otherSource,
  linesText,
  optionalNote,
  refundDoneCopy,
  refundDoneLabel,
  refundQrMode,
  refundSource,
  refundWho,
  suspectReason,
  tabFromParam,
  tabLabel,
  withOrdersParams,
} from './orders-view';

const ACCOUNT = { bankBin: '970436', accountNo: '0123456789', accountName: 'HA THI PHUONG' };

function refund(overrides: Partial<PendingRefund> = {}): PendingRefund {
  return {
    id: 11,
    amount: 42000,
    reason: 'admin_cancel',
    note: null,
    createdAt: '2026-11-27T03:12:00Z',
    orderCode: 'CMJ8N2VA',
    sepayId: null,
    customerName: 'Hà Phương',
    snapshotAccount: ACCOUNT,
    profileAccount: null,
    isSimulated: false,
    ...overrides,
  };
}

function lookup(overrides: Partial<OrderLookup> = {}): OrderLookup {
  return {
    code: 'CMA7K2Q9',
    status: 'pending_payment',
    total: 124000,
    paidAmount: 0,
    customerName: 'Trung Nguyễn',
    menuDate: '2026-11-30',
    ...overrides,
  };
}

const TODAY = '2026-11-30';
const LINES = [
  { dishName: 'Thịt rang cháy cạnh', qty: 1 },
  { dishName: 'Gà rang gừng', qty: 2 },
];

describe('URL state', () => {
  test('reads the tab and falls back to "Gửi quán"', () => {
    expect(tabFromParam('refunds')).toBe('refunds');
    expect(tabFromParam('transactions')).toBe('transactions');
    expect(tabFromParam(null)).toBe('shop');
    expect(tabFromParam('orders')).toBe('shop');
  });

  test('drops defaults (today, first tab) and keeps other params', () => {
    const params = new URLSearchParams('x=1&date=2026-11-27&tab=refunds');
    expect(withOrdersParams(params, { date: TODAY, tab: 'shop' }, TODAY).toString()).toBe('x=1');
    expect(
      withOrdersParams(params, { date: '2026-11-29', tab: 'delivery' }, TODAY).toString(),
    ).toBe('x=1&date=2026-11-29&tab=delivery');
    expect(params.toString()).toBe('x=1&date=2026-11-27&tab=refunds');
  });
});

describe('tabLabel', () => {
  test('adds counts to the two backlog tabs only when known', () => {
    const counts = { refunds: 2, transactions: 0 };
    expect(tabLabel('shop', counts)).toBe('Gửi quán');
    expect(tabLabel('delivery', counts)).toBe('Phát cơm');
    expect(tabLabel('refunds', counts)).toBe('Cần hoàn tiền (2)');
    expect(tabLabel('transactions', counts)).toBe('Giao dịch chưa khớp (0)');
    expect(tabLabel('refunds', { refunds: undefined, transactions: undefined })).toBe(
      'Cần hoàn tiền',
    );
  });
});

describe('text helpers', () => {
  test('lines and date-time', () => {
    expect(linesText(LINES)).toBe('Thịt rang cháy cạnh ×1, Gà rang gừng ×2');
    expect(formatVnDateTime('2026-11-30T02:47:00Z')).toBe('09:47 · 30/11');
    // 23:30 UTC là sáng hôm sau ở Việt Nam.
    expect(formatVnDateTime('2026-11-29T23:30:00Z')).toBe('06:30 · 30/11');
  });

  test('refund who, source and account', () => {
    expect(refundWho(refund())).toBe('Hà Phương');
    // Hoàn tay không gắn người dùng: gọi theo tên chủ tài khoản admin đã nhập.
    expect(refundWho(refund({ customerName: null }))).toBe('HA THI PHUONG');
    expect(refundWho(refund({ customerName: null, snapshotAccount: null }))).toBe(
      'Không rõ người chuyển',
    );
    expect(refundSource({ orderCode: 'CMJ8N2VA', sepayId: 92704 })).toBe('đơn CMJ8N2VA');
    expect(refundSource({ orderCode: null, sepayId: 92704 })).toBe('GD 92704');
    expect(refundSource({ orderCode: null, sepayId: null })).toBeNull();
    expect(
      accountLine({ bankBin: '970436', accountNo: '0123456789', accountName: 'HA THI PHUONG' }),
    ).toBe('Vietcombank · 0123456789 · HA THI PHUONG');
    expect(accountLine({ bankBin: '999999', accountNo: '1', accountName: 'A' })).toBe(
      '999999 · 1 · A',
    );
  });

  test('optional note is trimmed and empty means none', () => {
    expect(optionalNote('  quán báo hết món ')).toBe('quán báo hết món');
    expect(optionalNote('   ')).toBeUndefined();
  });
});

describe('admin cancel', () => {
  test('refunds what was paid for the order, fee included, never the overpaid part', () => {
    expect(adminRefundAmount({ paidAmount: 126000, total: 126000 })).toBe(126000);
    expect(adminRefundAmount({ paidAmount: 130000, total: 126000 })).toBe(126000);
    expect(adminRefundAmount({ paidAmount: 0, total: 126000 })).toBe(0);
  });

  test('explains what happens to the money and the portions', () => {
    expect(adminCancelDescription({ paidAmount: 0, total: 124000, lines: LINES })).toBe(
      'Đơn chưa nhận đồng nào. Hủy xong, 3 suất được trả lại mâm.',
    );
    const paid = adminCancelDescription({ paidAmount: 126000, total: 126000, lines: LINES });
    expect(paid).toContain('Đơn đã nhận 126.000đ');
    expect(paid).toContain('gồm cả phí dịch vụ');
    expect(paid).toContain('"Cần hoàn tiền"');
  });
});

describe('delivery and assign', () => {
  test('says why "Cơm đã tới" is not ready', () => {
    expect(deliveryHint({ status: 'published', closesAt: '2026-11-30T03:00:00Z' })).toBe(
      'Bấm được sau giờ chốt 10:00.',
    );
    expect(deliveryHint({ status: 'draft', closesAt: '2026-11-30T03:00:00Z' })).toContain('nháp');
  });

  test('only a full match is a success toast', () => {
    expect(assignToastKind('matched')).toBe('success');
    expect(assignToastKind('underpaid')).toBe('warning');
    expect(assignToastKind('late_payment')).toBe('warning');
    expect(assignToastKind('duplicate_payment')).toBe('warning');
  });
});

describe('refund rows', () => {
  test('simulated wins over a missing account, then account decides QR', () => {
    expect(refundQrMode(refund())).toBe('qr');
    expect(refundQrMode(refund({ snapshotAccount: null, profileAccount: ACCOUNT }))).toBe('qr');
    expect(refundQrMode(refund({ snapshotAccount: null }))).toBe('no_account');
    expect(refundQrMode(refund({ snapshotAccount: null, isSimulated: true }))).toBe('simulated');
    expect(refundQrMode(refund({ isSimulated: true }))).toBe('simulated');
  });

  test('"Đã hoàn" dialog names the destination for real money', () => {
    const copy = refundDoneCopy(refund());
    expect(copy.title).toBe('Đã chuyển xong 42.000đ cho Hà Phương?');
    expect(copy.description).toContain('Vietcombank · 0123456789 · HA THI PHUONG');
    expect(copy.description).toContain('"HOAN CMJ8N2VA"');
    expect(copy.confirmLabel).toBe('Đã hoàn');
    expect(refundDoneCopy(refund({ snapshotAccount: null })).description).toContain(
      'chưa có tài khoản nhận',
    );
  });

  test('simulated rows are only cleaned up', () => {
    const copy = refundDoneCopy(refund({ isSimulated: true }));
    expect(copy.title).toBe('Dọn dòng hoàn giả lập?');
    expect(copy.description).toContain('không chuyển tiền thật');
    expect(copy.confirmLabel).toBe('Dọn dòng');
  });

  test('each row button has its own name', () => {
    expect(refundDoneLabel(refund())).toBe('Đã hoàn 42.000đ cho Hà Phương · đơn CMJ8N2VA');
    expect(
      refundDoneLabel(
        refund({ isSimulated: true, orderCode: null, sepayId: -7, customerName: null }),
      ),
    ).toBe('Đã hoàn (giả lập) 42.000đ cho HA THI PHUONG · GD -7');
  });
});

describe('assign confirm', () => {
  test('summarises the order', () => {
    expect(assignOrderSummary(lookup())).toBe(
      'Đơn của Trung Nguyễn · mâm 30/11 · tổng 124.000đ · đã trả 0đ · chờ thanh toán',
    );
    expect(assignOrderSummary(lookup({ menuDate: '' }))).not.toContain('mâm');
  });

  test('warns when the money will not simply pay the order', () => {
    expect(assignWarning(124000, lookup())).toBeNull();
    expect(assignWarning(100000, lookup())).toBe('Khoản này chưa đủ: đơn vẫn còn thiếu 24.000đ.');
    expect(assignWarning(24000, lookup({ paidAmount: 100000 }))).toBeNull();
    expect(assignWarning(130000, lookup())).toContain('phần thừa 6.000đ');
    expect(assignWarning(45000, lookup({ status: 'paid', paidAmount: 124000 }))).toContain(
      'Cần hoàn tiền',
    );
    expect(assignWarning(45000, lookup({ status: 'cancelled' }))).toBe(
      'Đơn đã hủy nên khoản này sẽ chuyển sang Cần hoàn tiền.',
    );
    expect(assignWarning(45000, lookup({ status: 'expired' }))).toContain('hết hạn');
  });
});

describe('isTerminalError', () => {
  test('closes the dialog only when retrying cannot help', () => {
    expect(isTerminalError(new ApiError('REFUND_ALREADY_DONE'))).toBe(true);
    expect(isTerminalError(new ApiError('TX_NOT_ASSIGNABLE'))).toBe(true);
    expect(isTerminalError(new ApiError('SUSPECT_NOT_FOUND'))).toBe(true);
    expect(isTerminalError(new ApiError('SUSPECT_RESOLVED'))).toBe(true);
    expect(isTerminalError(new ApiError('NETWORK_ERROR'))).toBe(false);
    expect(isTerminalError(new Error('REFUND_ALREADY_DONE'))).toBe(false);
  });
});

function suspect(overrides: Partial<SuspectTransaction> = {}): SuspectTransaction {
  return {
    sepayId: 92811,
    source: 'reconcile',
    amount: 45000,
    content: 'CMA7K2Q9 com trua',
    code: 'CMA7K2Q9',
    transactionDate: '2026-11-30 09:47:12',
    referenceCode: 'FT2633400128',
    createdAt: '2026-11-30T03:05:00Z',
    match: {
      sepayId: 92704,
      amount: 45000,
      content: 'CMA7K2Q9 com trua',
      transactionDate: '2026-11-30T02:47:12Z',
      referenceCode: 'FT2633400128',
      orderCode: 'CMA7K2Q9',
    },
    ...overrides,
  };
}

describe('suspect transactions', () => {
  test('formats the raw SePay time (already VN time)', () => {
    expect(formatSepayTime('2026-11-30 09:47:12')).toBe('09:47 · 30/11');
    expect(formatSepayTime('2026-11-30T09:47:12')).toBe('09:47 · 30/11');
    expect(formatSepayTime('hôm qua')).toBe('hôm qua');
    expect(formatSepayTime(null)).toBe('—');
  });

  test('the recorded copy came from the other source', () => {
    expect(otherSource('webhook')).toBe('reconcile');
    expect(otherSource('reconcile')).toBe('webhook');
  });

  test('explains what matched', () => {
    expect(suspectReason(suspect())).toBe(
      'Cùng số tiền và cùng mã tham chiếu với một khoản đã ghi từ Webhook SePay. App chưa ghi khoản này để không cộng tiền hai lần.',
    );
    const sameTime = suspect({ referenceCode: 'FT999', source: 'webhook' });
    expect(suspectReason(sameTime)).toContain(
      'cùng giờ ngân hàng với một khoản đã ghi từ Đối soát SePay',
    );
    expect(suspectReason(suspect({ match: null }))).toContain('mã tham chiếu hoặc giờ ngân hàng');
  });

  test('accept toast follows the database result', () => {
    expect(acceptSuspectToast('matched', 92811)).toEqual({
      kind: 'success',
      title: 'Đã ghi nhận GD 92811',
      description: 'Khớp đơn, đơn đã đủ tiền.',
    });
    expect(acceptSuspectToast('underpaid', 1).kind).toBe('warning');
    expect(acceptSuspectToast('late_payment', 1).description).toContain('Cần hoàn tiền');
    expect(acceptSuspectToast('duplicate_payment', 1).description).toContain('đã trả rồi');
    expect(acceptSuspectToast('no_order', 1)).toMatchObject({ kind: 'info' });
    expect(acceptSuspectToast('duplicate', 7).title).toBe('GD 7 đã được ghi từ trước');
  });
});
