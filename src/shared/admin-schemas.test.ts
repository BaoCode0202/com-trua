import { describe, expect, test } from 'vitest';
import {
  dishFormSchema,
  menuItemPriceSchema,
  menuItemQuotaSchema,
  normalizeAccountName,
  settingsFormSchema,
  settingsFormToRow,
  settingsRowToForm,
  type SettingsRow,
} from './admin-schemas';

const SETTINGS_ROW: SettingsRow = {
  is_open: true,
  cutoff_time: '10:00:00',
  payment_window: '00:15:00',
  max_qty_per_order: 10,
  max_orders_per_day: 5,
  delivery_place: 'Văn phòng',
  delivery_time: '12:00:00',
  bank_code: '970422',
  bank_account_no: '0123456789',
  bank_account_name: 'NGUYEN VAN A',
  service_fee: 0,
};

describe('dishFormSchema', () => {
  test('accepts a dish and reads the price typed with dots', () => {
    const parsed = dishFormSchema.parse({
      name: '  Cá kho riềng ',
      defaultPrice: '45.000',
      tag: '',
    });

    expect(parsed).toEqual({ name: 'Cá kho riềng', defaultPrice: 45000, tag: null });
  });

  test('keeps a tag and trims it', () => {
    const parsed = dishFormSchema.parse({
      name: 'Cơm cháy',
      defaultPrice: '50000',
      tag: ' Đặc sản ',
    });

    expect(parsed.tag).toBe('Đặc sản');
  });

  test.each([
    ['an empty name', { name: '  ', defaultPrice: '40000', tag: '' }],
    ['a price that is not a number', { name: 'Nem rán', defaultPrice: 'bốn chục', tag: '' }],
    ['a price below 1.000đ', { name: 'Nem rán', defaultPrice: '500', tag: '' }],
    [
      'a tag longer than 40 characters',
      { name: 'Nem rán', defaultPrice: '40000', tag: 'x'.repeat(41) },
    ],
  ])('rejects %s', (_label, input) => {
    expect(dishFormSchema.safeParse(input).success).toBe(false);
  });
});

describe('menu item fields', () => {
  test('price must be a positive amount', () => {
    expect(menuItemPriceSchema.parse('42.000')).toBe(42000);
    expect(menuItemPriceSchema.safeParse('0').success).toBe(false);
  });

  test('an empty quota means unlimited', () => {
    expect(menuItemQuotaSchema.parse('')).toBeNull();
    expect(menuItemQuotaSchema.parse(' 6 ')).toBe(6);
    expect(menuItemQuotaSchema.safeParse('-1').success).toBe(false);
    expect(menuItemQuotaSchema.safeParse('2.5').success).toBe(false);
  });
});

describe('normalizeAccountName', () => {
  test('upper-cases and removes Vietnamese marks, as bank apps expect', () => {
    expect(normalizeAccountName('  Nguyễn Văn   Đức ')).toBe('NGUYEN VAN DUC');
  });

  test('turns a lowercase đ into D', () => {
    expect(normalizeAccountName('đỗ đình đạt')).toBe('DO DINH DAT');
  });
});

describe('payment window read from the database', () => {
  test.each([
    ['00:15:00', 15],
    ['01:00:00', 60],
    ['00:15:30', 15],
    ['15 mins', 15],
    ['@ 15 mins', 15],
    ['1 day', 1440],
    ['1 day 00:15:00', 1455],
  ])('reads the interval %j as %i minutes', (interval, minutes) => {
    const form = settingsRowToForm({ ...SETTINGS_ROW, payment_window: interval });

    expect(form.paymentWindowMinutes).toBe(minutes);
  });

  test.each(['-00:15:00', 'PT15M', 'mười lăm phút', ''])(
    'does not guess a value for %j: the form shows an error instead',
    (interval) => {
      const form = settingsRowToForm({ ...SETTINGS_ROW, payment_window: interval });

      expect(Number.isNaN(form.paymentWindowMinutes)).toBe(true);
      expect(settingsFormSchema.safeParse(form).success).toBe(false);
    },
  );
});

describe('settings form', () => {
  test('converts a database row to form values and back without loss', () => {
    // Act
    const form = settingsRowToForm(SETTINGS_ROW);
    const row = settingsFormToRow(settingsFormSchema.parse(form));

    // Assert
    expect(form.cutoffTime).toBe('10:00');
    expect(form.paymentWindowMinutes).toBe(15);
    expect(form.deliveryTime).toBe('12:00');
    expect(row).toEqual({
      ...SETTINGS_ROW,
      cutoff_time: '10:00',
      payment_window: '15 minutes',
      delivery_time: '12:00',
    });
  });

  test('allows saving before the bank account is known', () => {
    const form = settingsRowToForm({
      ...SETTINGS_ROW,
      bank_code: '',
      bank_account_no: '',
      bank_account_name: '',
      delivery_time: null,
    });

    expect(settingsFormSchema.safeParse(form).success).toBe(true);
    expect(settingsFormToRow(settingsFormSchema.parse(form)).delivery_time).toBeNull();
  });

  test.each([
    ['an unknown bank BIN', { bankBin: '123456' }],
    ['an account number with letters', { bankAccountNo: '01234abc' }],
    ['a cutoff time that is not HH:MM', { cutoffTime: '25:00' }],
    ['a zero payment window', { paymentWindowMinutes: 0 }],
    ['a negative service fee', { serviceFee: -1000 }],
    ['an account number without bank', { bankBin: '' }],
  ])('rejects %s', (_label, change) => {
    const form = { ...settingsRowToForm(SETTINGS_ROW), ...change };

    expect(settingsFormSchema.safeParse(form).success).toBe(false);
  });

  test.each([
    ['a payment window above 60 minutes', { paymentWindowMinutes: 61 }],
    ['more than 50 portions per order', { maxQtyPerOrder: 51 }],
    ['more than 20 orders per day', { maxOrdersPerDay: 21 }],
    ['a service fee above 20.000đ', { serviceFee: 20001 }],
  ])('rejects %s', (_label, change) => {
    const form = { ...settingsRowToForm(SETTINGS_ROW), ...change };

    expect(settingsFormSchema.safeParse(form).success).toBe(false);
  });

  test('normalises the account holder name when saving', () => {
    const form = { ...settingsRowToForm(SETTINGS_ROW), bankAccountName: 'Nguyễn Văn A' };

    expect(settingsFormToRow(settingsFormSchema.parse(form)).bank_account_name).toBe(
      'NGUYEN VAN A',
    );
  });
});
