// Ngày giờ theo giờ Việt Nam (CLAUDE.md quy tắc 5). Ngày lưu dạng chuỗi "YYYY-MM-DD" như cột
// `daily_menus.menu_date`; thời điểm lưu dạng ISO như các cột timestamptz.

export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_LABELS = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];

const vnDateParts = new Intl.DateTimeFormat('en-US', {
  timeZone: VN_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const vnClockParts = new Intl.DateTimeFormat('en-US', {
  timeZone: VN_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function partValue(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

/** Ngày dương lịch ở Việt Nam của một thời điểm, VD 00:30 sáng 28/11 giờ VN → "2026-11-28". */
export function vnDateOf(instant: Date): string {
  const parts = vnDateParts.formatToParts(instant);
  return `${partValue(parts, 'year')}-${partValue(parts, 'month')}-${partValue(parts, 'day')}`;
}

function parseDateString(date: string): Date | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const [, year, month, day] = match;
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return parsed.toISOString().slice(0, 10) === date ? parsed : null;
}

export function isDateString(value: string): boolean {
  return parseDateString(value) !== null;
}

function requireDate(date: string): Date {
  const parsed = parseDateString(date);
  if (!parsed) throw new Error(`Ngày không hợp lệ: ${date}`);
  return parsed;
}

export function addDays(date: string, days: number): string {
  return new Date(requireDate(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** "dd/mm", VD "05/01". */
export function formatVnShortDate(date: string): string {
  const [, month, day] = date.split('-');
  requireDate(date);
  return `${day}/${month}`;
}

/** Thứ và ngày kiểu miền Bắc như mockup, VD "thứ Hai 30/11", "Chủ nhật 29/11". */
export function formatVnDayLabel(date: string): string {
  const weekday = WEEKDAY_LABELS[requireDate(date).getUTCDay()];
  return `${weekday} ${formatVnShortDate(date)}`;
}

/** Giờ:phút ở Việt Nam của một thời điểm, VD "10:00". */
export function formatVnClock(instant: string | Date): string {
  const parts = vnClockParts.formatToParts(
    typeof instant === 'string' ? new Date(instant) : instant,
  );
  return `${partValue(parts, 'hour')}:${partValue(parts, 'minute')}`;
}
