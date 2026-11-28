import { describe, expect, test } from 'vitest';
import {
  adminCancelBodySchema,
  assignTransactionBodySchema,
  manualRefundBodySchema,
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
