// Đồng hồ đếm ngược: dấu triện "Chốt mâm sau" (trang chủ), chip trạng thái menu (admin), hạn
// thanh toán (trang thanh toán).

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const MINUTES_PER_HOUR = 60;
const SECONDS_PER_MINUTE = 60;

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

function toMs(instant: string | Date): number {
  return typeof instant === 'string' ? Date.parse(instant) : instant.getTime();
}

/**
 * Thời gian còn lại tới `closesAt`, dạng "giờ:phút" như "01:24". Làm tròn lên theo phút để không
 * hiện "00:00" khi mâm vẫn còn mở; đã qua giờ chốt thì trả "00:00". Quá 24 giờ thì số giờ cứ tăng
 * ("26:05"), vì menu có thể publish trước cho ngày mai.
 */
export function formatRemaining(closesAt: string | Date, now: Date): string {
  const remainingMs = Math.max(0, toMs(closesAt) - now.getTime());
  const totalMinutes = Math.ceil(remainingMs / MINUTE_MS);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  return `${twoDigits(hours)}:${twoDigits(minutes)}`;
}

/**
 * Thời gian còn lại tới `deadline` dạng "phút:giây" ("14:05"), hoặc "giờ:phút:giây" khi còn từ
 * một giờ trở lên ("1:02:05"). Làm tròn lên theo giây; quá hạn thì "00:00".
 */
export function formatCountdown(deadline: string | Date, now: Date): string {
  const remainingMs = Math.max(0, toMs(deadline) - now.getTime());
  const totalSeconds = Math.ceil(remainingMs / SECOND_MS);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const totalMinutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const clock = `${twoDigits(minutes)}:${twoDigits(seconds)}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
}

/** Số phút còn lại (làm tròn lên) tới `deadline`; 0 khi đã qua. */
export function minutesLeft(deadline: string | Date, now: Date): number {
  return Math.max(0, Math.ceil((toMs(deadline) - now.getTime()) / MINUTE_MS));
}
