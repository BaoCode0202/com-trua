import { z } from '@shared/zod';

// Dữ liệu SePay gửi tới webhook (developer.sepay.vn › Webhooks › Tích hợp). Đã qua chữ ký HMAC
// nhưng vẫn kiểm tra kiểu trước khi đưa vào database: sai dạng thì trả 400 ngay, không để hàm
// apply_bank_transaction lỗi rồi SePay gửi lại vô ích. Chỉ chặt ở những trường app thật sự dùng;
// trường SePay có thể bỏ trống (code, subAccount, content...) thì cho phép null.

/** "YYYY-MM-DD HH:mm:ss", giờ Việt Nam, không kèm múi giờ. */
const VN_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
/** Cột `amount` trong database là int (tối đa ~2,1 tỷ). */
const MAX_AMOUNT = 2_000_000_000;

/** Ngày giờ có thật (không phải "2026-13-45 99:99:99" làm database lỗi khi đổi kiểu). */
export function isValidVnDateTime(value: string): boolean {
  const parts = VN_DATE_TIME.exec(value);
  if (!parts) return false;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  const instant = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    instant.getUTCFullYear() === year &&
    instant.getUTCMonth() === month - 1 &&
    instant.getUTCDate() === day &&
    instant.getUTCHours() === hour &&
    instant.getUTCMinutes() === minute &&
    instant.getUTCSeconds() === second
  );
}

export const sepayPayloadSchema = z.object({
  /** Id giao dịch của SePay, giữ nguyên khi gửi lại: khoá chống ghi trùng. 0 = nút "Gửi thử". */
  id: z.number().int().refine(Number.isSafeInteger),
  transactionDate: z.string().refine(isValidVnDateTime),
  accountNumber: z.string().max(50),
  /** Số tài khoản ảo (VA) khách chuyển vào; rỗng nếu không qua VA. */
  subAccount: z.string().max(50).nullish(),
  /** Mã thanh toán SePay tách được theo "Cấu trúc mã thanh toán"; null/rỗng nếu không khớp. */
  code: z.string().max(50).nullish(),
  content: z.string().max(2000).nullish(),
  transferType: z.enum(['in', 'out']),
  transferAmount: z.number().int().positive().max(MAX_AMOUNT),
});

export type SepayPayload = z.infer<typeof sepayPayloadSchema>;

/** Id 0 là dữ liệu mẫu của nút "Gửi thử" trên SePay, không phải giao dịch thật. */
export function isSepayTestSend(payload: Pick<SepayPayload, 'id'>): boolean {
  return payload.id === 0;
}
