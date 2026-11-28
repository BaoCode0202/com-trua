// Đồng hồ đếm ngược tới giờ chốt trên chip trạng thái của trang /admin/menu.

const MINUTE_MS = 60 * 1000;
const MINUTES_PER_HOUR = 60;

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Thời gian còn lại tới `closesAt`, dạng "giờ:phút" như "01:24". Làm tròn lên theo phút để không
 * hiện "00:00" khi mâm vẫn còn mở; đã qua giờ chốt thì trả "00:00". Quá 24 giờ thì số giờ cứ tăng
 * ("26:05"), vì menu có thể publish trước cho ngày mai.
 */
export function formatRemaining(closesAt: string | Date, now: Date): string {
  const closesAtMs = typeof closesAt === 'string' ? Date.parse(closesAt) : closesAt.getTime();
  const remainingMs = Math.max(0, closesAtMs - now.getTime());
  const totalMinutes = Math.ceil(remainingMs / MINUTE_MS);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  return `${twoDigits(hours)}:${twoDigits(minutes)}`;
}
