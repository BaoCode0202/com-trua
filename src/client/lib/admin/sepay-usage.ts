// Khối "Giao dịch tiền vào tháng này" ở trang Cài đặt (PLAN mục 15.8): so số giao dịch với hạn
// mức gói SePay Free để Baro cân nhắc phí dịch vụ.

const PERCENT = 100;
/** Từ 80% hạn mức thì thanh chuyển vàng lúa để báo sắp hết. */
const NEAR_LIMIT_RATIO = 0.8;

/** Màu thanh: xanh núi khi còn nhiều, vàng lúa khi gần hết, đỏ son khi đã vượt. */
export type SepayUsageTone = 'ok' | 'near' | 'over';

export interface SepayUsage {
  tone: SepayUsageTone;
  /** Độ dài phần đã dùng của thanh, 0–100 (vượt hạn mức thì đầy thanh). */
  percent: number;
  /** Giá trị cho `aria-valuenow`, không vượt hạn mức. */
  valueNow: number;
  /** Đọc thành lời cho trình đọc màn hình, VD "186 trên 50 giao dịch". */
  valueText: string;
  /** Câu ghi chú dưới thanh. */
  note: string;
}

function usageNote(count: number, quota: number): string {
  if (count > quota) {
    return `Đã vượt gói Free của SePay ${count - quota} giao dịch. Cân nhắc thu phí hoặc lên gói.`;
  }
  if (count === quota) {
    return `Đã dùng hết ${quota} giao dịch miễn phí của gói Free tháng này.`;
  }
  return `Còn ${quota - count} giao dịch miễn phí trong gói Free của SePay tháng này.`;
}

function usageTone(count: number, quota: number): SepayUsageTone {
  if (count > quota) return 'over';
  return count >= quota * NEAR_LIMIT_RATIO ? 'near' : 'ok';
}

export function sepayUsage(count: number, quota: number): SepayUsage {
  const valueNow = Math.min(count, quota);
  return {
    tone: usageTone(count, quota),
    percent: quota > 0 ? Math.round((valueNow / quota) * PERCENT) : PERCENT,
    valueNow,
    valueText: `${count} trên ${quota} giao dịch`,
    note: usageNote(count, quota),
  };
}
