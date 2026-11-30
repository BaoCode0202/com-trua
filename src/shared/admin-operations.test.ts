import { describe, expect, test } from 'vitest';
import {
  adminCancelBodySchema,
  adminSwapBodySchema,
  assignTransactionBodySchema,
  manualRefundBodySchema,
  MAX_SWAP_QTY,
} from './admin-operations';

describe('assignTransactionBodySchema', () => {
  test('accepts an order code typed in lower case', () => {
    expect(assignTransactionBodySchema.parse({ orderCode: ' cma7k2q9 ' })).toEqual({
      orderCode: 'CMA7K2Q9',
    });
  });

  test.each(['CMA7K2Q', 'XYA7K2Q9', 'CMA7K2Q9X', ''])('rejects %j', (orderCode) => {
    expect(assignTransactionBodySchema.safeParse({ orderCode }).success).toBe(false);
  });
});

describe('adminCancelBodySchema', () => {
  test('takes an optional reason up to 200 characters', () => {
    expect(adminCancelBodySchema.parse({})).toEqual({});
    expect(adminCancelBodySchema.parse({ note: '  quán báo hết món ' })).toEqual({
      note: 'quán báo hết món',
    });
    expect(adminCancelBodySchema.safeParse({ note: 'x'.repeat(201) }).success).toBe(false);
  });
});

describe('manualRefundBodySchema', () => {
  test('validates the account like the refund account form, plus a note', () => {
    expect(
      manualRefundBodySchema.parse({
        bankBin: '970422',
        accountNo: '0123 456 789',
        accountName: 'Nguyễn Văn A',
        note: 'chuyển nhầm',
      }),
    ).toEqual({
      bankBin: '970422',
      accountNo: '0123456789',
      accountName: 'NGUYEN VAN A',
      note: 'chuyển nhầm',
    });
    expect(
      manualRefundBodySchema.safeParse({ bankBin: 'MB', accountNo: '1', accountName: '' }).success,
    ).toBe(false);
  });
});

describe('adminSwapBodySchema', () => {
  test('accepts exactly one replacement and trims the note', () => {
    expect(
      adminSwapBodySchema.parse({ orderItemId: 41, qty: 2, toMenuItemId: 12, note: ' hết cá ' }),
    ).toEqual({ orderItemId: 41, qty: 2, toMenuItemId: 12, note: 'hết cá' });
    expect(adminSwapBodySchema.parse({ orderItemId: 41, qty: 1, toDishId: 3 })).toEqual({
      orderItemId: 41,
      qty: 1,
      toDishId: 3,
    });
  });

  test.each([
    ['no replacement', { orderItemId: 41, qty: 1 }],
    ['both replacements', { orderItemId: 41, qty: 1, toMenuItemId: 12, toDishId: 3 }],
    ['a fractional quantity', { orderItemId: 41, qty: 1.5, toMenuItemId: 12 }],
    [
      'more portions than any order can hold',
      { orderItemId: 41, qty: MAX_SWAP_QTY + 1, toMenuItemId: 12 },
    ],
    ['a negative line id', { orderItemId: -1, qty: 1, toMenuItemId: 12 }],
  ])('rejects %s', (_label, body) => {
    expect(adminSwapBodySchema.safeParse(body).success).toBe(false);
  });
});
