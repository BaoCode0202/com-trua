import { describe, expect, test } from 'vitest';
import { menuItemPriceSchema, menuItemQuotaSchema } from '@shared/admin-schemas';
import { dishFormDefaults, fieldErrorText, parseFieldInput, parseIntegerInput } from './form-input';

describe('parseFieldInput', () => {
  test('reads a typed price into đồng', () => {
    expect(parseFieldInput(menuItemPriceSchema, '45.000')).toEqual({ ok: true, value: 45000 });
  });

  test('returns the schema message for an invalid price', () => {
    expect(parseFieldInput(menuItemPriceSchema, 'bốn lăm')).toEqual({
      ok: false,
      message: 'Nhập giá bằng số, VD 40.000',
    });
    expect(parseFieldInput(menuItemPriceSchema, '500')).toEqual({
      ok: false,
      message: 'Giá ít nhất 1.000đ',
    });
  });

  test('an empty quota means unlimited', () => {
    expect(parseFieldInput(menuItemQuotaSchema, '  ')).toEqual({ ok: true, value: null });
    expect(parseFieldInput(menuItemQuotaSchema, '6')).toEqual({ ok: true, value: 6 });
  });

  test('rejects a quota that is not a whole number', () => {
    expect(parseFieldInput(menuItemQuotaSchema, '2.5')).toEqual({
      ok: false,
      message: 'Số suất là số nguyên từ 0 tới 1000',
    });
  });
});

describe('parseIntegerInput', () => {
  test('reads whole numbers', () => {
    expect(parseIntegerInput('15')).toBe(15);
    expect(parseIntegerInput(' 0 ')).toBe(0);
  });

  test('turns anything else into NaN so the schema reports it', () => {
    expect(parseIntegerInput('')).toBeNaN();
    expect(parseIntegerInput('15.5')).toBeNaN();
    expect(parseIntegerInput('-3')).toBeNaN();
    expect(parseIntegerInput('mười')).toBeNaN();
  });
});

describe('fieldErrorText', () => {
  test('replaces the English type error of zod with Vietnamese', () => {
    expect(
      fieldErrorText({ type: 'invalid_type', message: 'Invalid input: expected number' }),
    ).toBe('Nhập một số nguyên, VD 15');
  });

  test('keeps the schema message for other errors', () => {
    expect(fieldErrorText({ type: 'too_small', message: 'Ít nhất 5 phút' })).toBe('Ít nhất 5 phút');
  });

  test('is undefined when the field has no error', () => {
    expect(fieldErrorText(undefined)).toBeUndefined();
  });
});

describe('dishFormDefaults', () => {
  test('is empty for a new dish', () => {
    expect(dishFormDefaults(null)).toEqual({ name: '', defaultPrice: '', tag: '' });
  });

  test('fills in the dish being edited, price grouped by thousands', () => {
    const dish = { id: 3, name: 'Cá kho riềng', defaultPrice: 45000, tag: null };

    expect(dishFormDefaults(dish)).toEqual({
      name: 'Cá kho riềng',
      defaultPrice: '45.000',
      tag: '',
    });
  });
});
