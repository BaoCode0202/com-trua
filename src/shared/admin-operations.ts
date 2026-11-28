import { z } from './zod';
import { refundAccountFormSchema } from './refund-account';

// Body của các API admin vận hành (PLAN mục 10, 15.7). Quy tắc thật nằm trong database (012).

export const MAX_ADMIN_NOTE_LENGTH = 200;
const ORDER_CODE = /^CM[A-Z0-9]{6}$/;

const note = z.string().trim().max(MAX_ADMIN_NOTE_LENGTH, 'Tối đa 200 ký tự').optional();

/** Admin hủy đơn: ghi chú lý do (VD "quán báo hết món"), không bắt buộc. */
export const adminCancelBodySchema = z.object({ note });

/** Gán giao dịch chưa khớp vào đơn theo mã (gõ thường hay hoa đều được). */
export const assignTransactionBodySchema = z.object({
  orderCode: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(ORDER_CODE, 'Mã đơn dạng CM + 6 ký tự, VD CMA7K2Q9')),
});

/** Tạo yêu cầu hoàn cho giao dịch chưa khớp: tài khoản người chuyển (admin nhập) và ghi chú. */
export const manualRefundBodySchema = refundAccountFormSchema.extend({ note });

/** Bỏ qua giao dịch không cần gán, không cần hoàn (VD lãi ngân hàng): lý do bắt buộc. */
export const ignoreTransactionBodySchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, 'Ghi lý do bỏ qua giao dịch này')
    .max(MAX_ADMIN_NOTE_LENGTH, 'Tối đa 200 ký tự'),
});

export type AdminCancelBody = z.infer<typeof adminCancelBodySchema>;
export type AssignTransactionBody = z.infer<typeof assignTransactionBodySchema>;
export type ManualRefundBody = z.infer<typeof manualRefundBodySchema>;
export type IgnoreTransactionBody = z.infer<typeof ignoreTransactionBodySchema>;

/** Kết quả bỏ qua giao dịch. */
export interface IgnoreTransactionDto {
  sepayId: number;
  matchStatus: 'ignored';
}

/** Kết quả gán giao dịch (như apply_payment trong database). */
export type AssignResult = 'matched' | 'underpaid' | 'late_payment' | 'duplicate_payment';

export interface AssignTransactionDto {
  result: AssignResult;
}

export interface RefundDto {
  id: number;
  status: 'pending' | 'done';
  doneAt: string | null;
}
