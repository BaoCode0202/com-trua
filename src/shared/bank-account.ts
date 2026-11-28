import { BANKS } from './banks';

// Quy tắc chung cho số tài khoản ngân hàng: tài khoản nhận tiền của quán (Cài đặt) và tài khoản
// nhận hoàn của người đặt (hồ sơ). Cùng số với CHECK trong database (migration 008, 011).

export const ACCOUNT_NO_PATTERN = /^\d{4,20}$/;
export const MAX_ACCOUNT_NAME_LENGTH = 50;

const BANK_BINS: ReadonlySet<string> = new Set(BANKS.map((bank) => bank.bin));

/** Mã BIN có trong danh sách ngân hàng VietQR (src/shared/banks.ts). */
export function isKnownBankBin(bin: string): boolean {
  return BANK_BINS.has(bin);
}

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

/** Chỉ để hiện: "•••• 6789". */
export function maskAccountNo(accountNo: string): string {
  return `•••• ${accountNo.slice(-4)}`;
}
