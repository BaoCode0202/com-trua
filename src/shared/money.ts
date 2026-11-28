// Tiền Việt Nam đồng: số nguyên, nhóm hàng nghìn bằng dấu chấm, VD "40.000đ".

/** Giới hạn trên cho số tiền gõ tay (100 triệu), chặn lỡ tay gõ thừa số 0. */
const MAX_INPUT_AMOUNT = 100_000_000;
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;

export function formatThousands(amount: number): string {
  return Math.trunc(amount).toString().replace(THOUSANDS, '.');
}

export function formatVnd(amount: number): string {
  return `${formatThousands(amount)}đ`;
}

/**
 * Đọc số tiền người dùng gõ: chấp nhận "40.000", "40000", "40 000", "40.000đ".
 * Trả về null khi không phải số nguyên dương hợp lệ.
 */
export function parseVndInput(input: string): number | null {
  const compact = input.replace(/[\s.]/g, '').replace(/đ$/i, '');
  if (!/^\d+$/.test(compact)) return null;
  const amount = Number(compact);
  return Number.isSafeInteger(amount) && amount <= MAX_INPUT_AMOUNT ? amount : null;
}
