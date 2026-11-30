import { z } from './zod';
import { refundAccountFormSchema } from './refund-account';

// Body của các API admin vận hành (PLAN mục 10, 15.7). Quy tắc thật nằm trong database (012).

export const MAX_ADMIN_NOTE_LENGTH = 200;
const ORDER_CODE = /^CM[A-Z0-9]{6}$/;

const note = z.string().trim().max(MAX_ADMIN_NOTE_LENGTH, 'Tối đa 200 ký tự').optional();

/** Admin hủy đơn: ghi chú lý do (VD "quán báo hết món"), không bắt buộc. */
export const adminCancelBodySchema = z.object({ note });

/** Số suất tối đa của một dòng (cùng trần với `max_qty_per_order` trong Cài đặt, migration 008). */
export const MAX_SWAP_QTY = 50;
const rowId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);

/**
 * Admin đổi món trên một dòng của đơn (Phase 11, migration 016): đổi `qty` suất của dòng
 * `orderItemId` sang món trong thực đơn ngày đó (`toMenuItemId`) hoặc món trong danh mục
 * (`toDishId`), đúng một trong hai. Lời nhắn hiện cho người đặt, không bắt buộc.
 */
export const adminSwapBodySchema = z
  .object({
    orderItemId: rowId,
    qty: z.number().int().min(1).max(MAX_SWAP_QTY),
    toMenuItemId: rowId.optional(),
    toDishId: rowId.optional(),
    note,
  })
  .refine((body) => (body.toMenuItemId === undefined) !== (body.toDishId === undefined), {
    message: 'Chọn một món thay',
  });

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
export type AdminSwapBody = z.infer<typeof adminSwapBodySchema>;
export type AssignTransactionBody = z.infer<typeof assignTransactionBodySchema>;
export type ManualRefundBody = z.infer<typeof manualRefundBodySchema>;
export type IgnoreTransactionBody = z.infer<typeof ignoreTransactionBodySchema>;

/** Kết quả bỏ qua giao dịch. */
export interface IgnoreTransactionDto {
  sepayId: number;
  matchStatus: 'ignored';
}

/** "Bỏ qua" giao dịch nghi trùng (đúng là trùng): lý do bắt buộc, cùng quy tắc như bỏ qua giao dịch. */
export const dismissSuspectBodySchema = ignoreTransactionBodySchema;
export type DismissSuspectBody = IgnoreTransactionBody;

/**
 * "Ghi nhận" giao dịch nghi trùng (là khoản khác): ghi nhầm là cộng tiền hai lần, nên cũng bắt buộc
 * lý do (review Phase 10). Cùng quy tắc như bỏ qua.
 */
export const acceptSuspectBodySchema = ignoreTransactionBodySchema;
export type AcceptSuspectBody = IgnoreTransactionBody;

/** Kết quả "Ghi nhận" giao dịch nghi trùng: như ghi một giao dịch mới (record_bank_transaction, 014). */
export type AcceptSuspectResult =
  'matched' | 'underpaid' | 'late_payment' | 'duplicate_payment' | 'no_order' | 'duplicate';

export interface AcceptSuspectDto {
  result: AcceptSuspectResult;
}

export interface DismissSuspectDto {
  sepayId: number;
  resolution: 'dismissed';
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
