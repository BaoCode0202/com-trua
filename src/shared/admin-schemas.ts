import { z } from 'zod';
import { BANKS } from './banks';
import { parseVndInput } from './money';

// Kiểm tra dữ liệu các form admin (Phase 4). Ô nhập trên form là chuỗi; schema đọc và đổi sang số.

const MIN_PRICE = 1000;
const MAX_PRICE = 1_000_000;
const MAX_QUOTA = 1000;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const ACCOUNT_NO = /^\d{4,20}$/;
const BANK_BINS: ReadonlySet<string> = new Set(BANKS.map((bank) => bank.bin));
const MINUTES_PER_DAY = 24 * 60;

/** Ô số của form (giá trị number, NaN khi bỏ trống hoặc gõ sai): báo lỗi bằng tiếng Việt. */
function wholeNumber() {
  return z.number({ error: 'Nhập một số' }).int('Nhập số nguyên');
}

/** Giá gõ tay ("45.000") → số nguyên đồng. */
const priceInput = z
  .string()
  .transform((value, ctx) => {
    const amount = parseVndInput(value);
    if (amount === null) {
      ctx.issues.push({ code: 'custom', message: 'Nhập giá bằng số, VD 40.000', input: value });
      return z.NEVER;
    }
    return amount;
  })
  .pipe(
    z
      .number()
      .int()
      .min(MIN_PRICE, 'Giá ít nhất 1.000đ')
      .max(MAX_PRICE, 'Giá nhiều nhất 1.000.000đ'),
  );

export const dishFormSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên món').max(80, 'Tên món tối đa 80 ký tự'),
  defaultPrice: priceInput,
  tag: z
    .string()
    .trim()
    .max(40, 'Nhãn tối đa 40 ký tự')
    .transform((value) => (value === '' ? null : value)),
});

export type DishFormInput = z.input<typeof dishFormSchema>;
export type DishFormValues = z.output<typeof dishFormSchema>;

/** Giá hôm nay của một món trong menu. */
export const menuItemPriceSchema = priceInput;

/** Số suất của một món: để trống là không giới hạn (null). */
export const menuItemQuotaSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === '') return null;
    if (!/^\d+$/.test(value) || Number(value) > MAX_QUOTA) {
      ctx.issues.push({
        code: 'custom',
        message: 'Số suất là số nguyên từ 0 tới 1000',
        input: value,
      });
      return z.NEVER;
    }
    return Number(value);
  });

/** Tên chủ tài khoản kiểu ngân hàng: chữ in hoa, không dấu, VD "NGUYEN VAN DUC". */
export function normalizeAccountName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Các cột của bảng `settings` mà trang Cài đặt sửa. */
export interface SettingsRow {
  is_open: boolean;
  cutoff_time: string;
  payment_window: string;
  max_qty_per_order: number;
  max_orders_per_day: number;
  delivery_place: string;
  delivery_time: string | null;
  bank_code: string;
  bank_account_no: string;
  bank_account_name: string;
  service_fee: number;
}

export const settingsFormSchema = z
  .object({
    isOpen: z.boolean(),
    cutoffTime: z.string().regex(CLOCK, 'Giờ dạng HH:MM, VD 10:00'),
    paymentWindowMinutes: wholeNumber().min(5, 'Ít nhất 5 phút').max(60, 'Nhiều nhất 60 phút'),
    maxQtyPerOrder: wholeNumber().min(1, 'Ít nhất 1 suất').max(50, 'Nhiều nhất 50 suất'),
    maxOrdersPerDay: wholeNumber().min(1, 'Ít nhất 1 đơn').max(20, 'Nhiều nhất 20 đơn'),
    deliveryPlace: z.string().trim().max(120, 'Tối đa 120 ký tự'),
    deliveryTime: z.union([z.literal(''), z.string().regex(CLOCK, 'Giờ dạng HH:MM, VD 12:00')]),
    bankBin: z.union([
      z.literal(''),
      z.string().refine((bin) => BANK_BINS.has(bin), 'Chọn ngân hàng trong danh sách'),
    ]),
    bankAccountNo: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || ACCOUNT_NO.test(value),
        'Số tài khoản chỉ gồm 4–20 chữ số',
      ),
    bankAccountName: z.string().trim().max(50, 'Tối đa 50 ký tự'),
    serviceFee: wholeNumber().min(0, 'Phí không âm').max(20000, 'Phí nhiều nhất 20.000đ'),
  })
  .superRefine((form, ctx) => {
    // Đã bắt đầu điền tài khoản nhận tiền thì phải đủ ngân hàng và số tài khoản.
    const hasAnyBankField =
      form.bankBin !== '' || form.bankAccountNo !== '' || form.bankAccountName !== '';
    if (hasAnyBankField && form.bankBin === '') {
      ctx.addIssue({ code: 'custom', path: ['bankBin'], message: 'Chọn ngân hàng' });
    }
    if (hasAnyBankField && form.bankAccountNo === '') {
      ctx.addIssue({ code: 'custom', path: ['bankAccountNo'], message: 'Nhập số tài khoản' });
    }
  });

export type SettingsFormValues = z.output<typeof settingsFormSchema>;

/** "00:15:00" (cách Postgres trả interval) hoặc "15 minutes" → 15. */
function intervalToMinutes(interval: string): number {
  let rest = interval.trim().replace(/^@\s*/, '');
  let minutes = 0;
  const days = /^(\d+)\s+days?(?:\s+|$)/.exec(rest);
  if (days) {
    minutes += Number(days[1]) * MINUTES_PER_DAY;
    rest = rest.slice(days[0].length);
  }
  if (rest === '') return days ? minutes : Number.NaN;

  const clock = /^(\d+):(\d{2}):(\d{2})(?:\.\d+)?$/.exec(rest);
  if (clock) return minutes + Number(clock[1]) * 60 + Number(clock[2]);
  const mins = /^(\d+)\s*min(?:ute)?s?$/.exec(rest);
  if (mins) return minutes + Number(mins[1]);
  // Dạng lạ (số âm, ISO "PT15M"...): không đoán, để form báo lỗi và admin nhập lại.
  return Number.NaN;
}

export function settingsRowToForm(row: SettingsRow): SettingsFormValues {
  return {
    isOpen: row.is_open,
    cutoffTime: row.cutoff_time.slice(0, 5),
    paymentWindowMinutes: intervalToMinutes(row.payment_window),
    maxQtyPerOrder: row.max_qty_per_order,
    maxOrdersPerDay: row.max_orders_per_day,
    deliveryPlace: row.delivery_place,
    deliveryTime: row.delivery_time ? row.delivery_time.slice(0, 5) : '',
    bankBin: row.bank_code,
    bankAccountNo: row.bank_account_no,
    bankAccountName: row.bank_account_name,
    serviceFee: row.service_fee,
  };
}

export function settingsFormToRow(form: SettingsFormValues): SettingsRow {
  return {
    is_open: form.isOpen,
    cutoff_time: form.cutoffTime,
    payment_window: `${form.paymentWindowMinutes} minutes`,
    max_qty_per_order: form.maxQtyPerOrder,
    max_orders_per_day: form.maxOrdersPerDay,
    delivery_place: form.deliveryPlace,
    delivery_time: form.deliveryTime === '' ? null : form.deliveryTime,
    bank_code: form.bankBin,
    bank_account_no: form.bankAccountNo,
    bank_account_name: normalizeAccountName(form.bankAccountName),
    service_fee: form.serviceFee,
  };
}
