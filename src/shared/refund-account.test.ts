import { describe, expect, test } from 'vitest';
import { maskAccountNo } from './bank-account';
import { refundAccountFormSchema } from './refund-account';

const VALID = { bankBin: '970422', accountNo: '0123456789', accountName: 'Nguyễn Văn Trung' };

describe('refundAccountFormSchema', () => {
  test('accepts a complete account and normalises the name the bank way', () => {
    expect(refundAccountFormSchema.parse(VALID)).toEqual({
      bankBin: '970422',
      accountNo: '0123456789',
      accountName: 'NGUYEN VAN TRUNG',
    });
  });

  test('strips spaces pasted inside the account number', () => {
    expect(refundAccountFormSchema.parse({ ...VALID, accountNo: ' 0123 456 789 ' }).accountNo).toBe(
      '0123456789',
    );
  });

  test.each([
    ['an unknown bank', { ...VALID, bankBin: '123456' }, 'Chọn ngân hàng'],
    ['no bank', { ...VALID, bankBin: '' }, 'Chọn ngân hàng'],
    [
      'letters in the account number',
      { ...VALID, accountNo: '0123abc' },
      'Số tài khoản chỉ gồm 4–20 chữ số',
    ],
    [
      'a too short account number',
      { ...VALID, accountNo: '123' },
      'Số tài khoản chỉ gồm 4–20 chữ số',
    ],
    ['an empty name', { ...VALID, accountName: '   ' }, 'Nhập tên chủ tài khoản'],
    [
      'a name longer than 50 characters',
      { ...VALID, accountName: 'A'.repeat(51) },
      'Tối đa 50 ký tự',
    ],
  ])('rejects %s', (_label, input, message) => {
    const result = refundAccountFormSchema.safeParse(input);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('maskAccountNo', () => {
  test('shows only the last four digits', () => {
    expect(maskAccountNo('0123456789')).toBe('•••• 6789');
  });
});
