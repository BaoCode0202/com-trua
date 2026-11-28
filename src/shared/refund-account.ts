import { z } from './zod';
import {
  ACCOUNT_NO_PATTERN,
  isKnownBankBin,
  MAX_ACCOUNT_NAME_LENGTH,
  normalizeAccountName,
} from './bank-account';

// Tài khoản nhận hoàn của người đặt (PLAN mục 15.5): lưu trong hồ sơ, dòng hoàn tiền chụp lại lúc
// tạo. Cùng quy tắc với CHECK trong database (migration 011).

export interface RefundAccount {
  /** Mã BIN 6 số của ngân hàng. */
  bankBin: string;
  accountNo: string;
  /** In hoa, không dấu, VD "NGUYEN VAN TRUNG". */
  accountName: string;
}

const WHITESPACE = /\s+/g;

export const refundAccountFormSchema = z.object({
  bankBin: z.string().refine(isKnownBankBin, 'Chọn ngân hàng'),
  // Dán "0123 456 789" từ app ngân hàng vẫn được: bỏ khoảng trắng trước khi kiểm tra.
  accountNo: z
    .string()
    .transform((value) => value.replace(WHITESPACE, ''))
    .pipe(z.string().regex(ACCOUNT_NO_PATTERN, 'Số tài khoản chỉ gồm 4–20 chữ số')),
  accountName: z
    .string()
    .transform(normalizeAccountName)
    .pipe(
      z
        .string()
        .min(1, 'Nhập tên chủ tài khoản')
        .max(MAX_ACCOUNT_NAME_LENGTH, `Tối đa ${MAX_ACCOUNT_NAME_LENGTH} ký tự`),
    ),
});

export type RefundAccountFormInput = z.input<typeof refundAccountFormSchema>;
