// Ảnh QR chuyển khoản bằng VietQR Quick Link (PLAN mục 11.1): miễn phí, không cần key.
// Dùng lại cho QR hoàn tiền ở trang admin (Phase 8).

export type VietQrTemplate = 'compact' | 'compact2' | 'qr_only' | 'print';

export interface VietQrInput {
  /** Mã BIN ngân hàng (6 số), VD "970422". */
  bankBin: string;
  accountNo: string;
  accountName: string;
  /** Số tiền (đồng). */
  amount: number;
  /** Nội dung chuyển khoản, VD mã đơn "CMA7K2Q9". */
  content: string;
  template?: VietQrTemplate;
}

const VIETQR_IMAGE_BASE = 'https://img.vietqr.io/image';

export function vietQrUrl({
  bankBin,
  accountNo,
  accountName,
  amount,
  content,
  template = 'compact2',
}: VietQrInput): string {
  const params = new URLSearchParams({
    amount: String(Math.max(0, Math.round(amount))),
    addInfo: content,
    accountName,
  });
  const path = [bankBin, accountNo, template].map(encodeURIComponent).join('-');
  return `${VIETQR_IMAGE_BASE}/${path}.png?${params.toString()}`;
}
