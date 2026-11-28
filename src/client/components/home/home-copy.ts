import { formatVnd } from '@shared/money';
import { minutesLeft } from '@client/lib/countdown';
import type { HomePhase, PublicSettings } from '@client/lib/menu/home-menu';

// Câu chữ của trang "Mâm hôm nay" (thuần, để test được). Giọng miền Bắc thân mật (PLAN mục 14.5).

/** Còn chừng này phút (hoặc ít hơn) thì nhắc "Còn 15 phút là chốt mâm" (PLAN mục 15.9). */
export const CLOSING_SOON_MINUTES = 15;

/** "10:00" → "10 giờ", "10:30" → "10 giờ 30", "09:05" → "9 giờ 05" (như "trước 10 giờ" trong mockup). */
export function clockPhrase(clock: string): string {
  const [hours, minutes] = clock.split(':');
  const hour = String(Number(hours));
  return minutes === '00' ? `${hour} giờ` : `${hour} giờ ${minutes}`;
}

/** Dòng dưới "Mâm cơm hôm nay": số món, phí, giới hạn suất (PLAN mục 15.2). */
export function menuDescription(
  itemCount: number,
  settings: Pick<PublicSettings, 'serviceFee' | 'maxQtyPerOrder'>,
): string {
  const fee =
    settings.serviceFee > 0
      ? `phí dịch vụ ${formatVnd(settings.serviceFee)}/đơn`
      : 'giá trọn suất, không phụ phí';
  return `${itemCount} món · ${fee} · mỗi đơn tối đa ${settings.maxQtyPerOrder} suất`;
}

export interface HeroIntroInput {
  phase: HomePhase;
  itemCount: number;
  /** Giờ chốt "HH:MM" giờ VN; null khi chưa có menu. */
  cutoffClock: string | null;
  /** Giờ cơm tới "HH:MM"; null nếu chưa đặt trong Cài đặt. */
  deliveryTime: string | null;
  /** "thứ Ba 01/12" khi menu đang hiện không phải của hôm nay (publish trước cho ngày mai). */
  otherDayLabel: string | null;
}

function deliveryClause(deliveryTime: string | null): string {
  return deliveryTime ? `, cơm về tận văn phòng lúc ${deliveryTime}` : '';
}

/** Đoạn giới thiệu dưới tiêu đề "Trưa nay ăn gì đấy?" theo trạng thái mâm. */
export function heroIntro(input: HeroIntroInput): string {
  const { phase, itemCount, cutoffClock, deliveryTime, otherDayLabel } = input;
  if (phase === 'shop-closed') return 'Hôm nay quán nghỉ, hẹn cả nhà hôm khác nhé!';
  if (phase === 'none' || !cutoffClock) {
    return 'Hôm nay chưa có mâm, chờ chút nhé. Quán dọn xong là món hiện ngay ở đây.';
  }
  const cutoff = clockPhrase(cutoffClock);
  if (phase === 'closed') {
    return `Mâm hôm nay đã chốt lúc ${cutoff}${deliveryClause(deliveryTime)}. Hẹn cả nhà trưa mai nhé!`;
  }
  const forDay = otherDayLabel ? ` cho ${otherDayLabel}` : '';
  const sameDay = otherDayLabel ? ' hôm đó' : '';
  return `Quán đã dọn sẵn ${itemCount} món${forDay} rồi. Chọn trước ${cutoff}${sameDay} nhé${deliveryClause(deliveryTime)}.`;
}

/** Dòng nhắc cuối "Mâm của bạn": hạn quét QR và hạn đổi ý. */
export function cartReminder(paymentWindowMinutes: number, cutoffClock: string): string {
  return `Quét QR trong ${paymentWindowMinutes} phút nhé. Đổi ý thì hủy trước ${clockPhrase(cutoffClock)}, tiền về lại tài khoản của bạn.`;
}

/** "01:24" → "1 giờ 24 phút", "00:08" → "8 phút": đọc đồng hồ dấu triện cho trình đọc màn hình. */
export function spokenRemaining(clock: string): string {
  const [hours, minutes] = clock.split(':').map(Number);
  const parts = [
    hours > 0 ? `${hours} giờ` : '',
    minutes > 0 || hours === 0 ? `${minutes} phút` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

/** Chip "3/10 suất" của "Mâm của bạn". */
export function portionsLabel(portionCount: number, maxQtyPerOrder: number): string {
  return `${portionCount}/${maxQtyPerOrder} suất`;
}

/** Số phút còn lại khi đã vào 15 phút cuối trước giờ chốt; null khi còn sớm hoặc đã chốt. */
export function closingSoonMinutes(closesAt: string, now: Date): number | null {
  const left = minutesLeft(closesAt, now);
  return left > 0 && left <= CLOSING_SOON_MINUTES ? left : null;
}
