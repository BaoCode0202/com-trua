import { formatVnClock, isDateString } from '@shared/time';
import { formatRemaining } from '@client/lib/countdown';
import type { AdminMenuItem } from './menu-data';
import type { MenuPhase } from './menu-phase';

// Chữ hiển thị (thuần, không gọi mạng) của trang /admin/menu, theo mockup AdminMenu.

/** Ngày đang xem lấy từ `?date=YYYY-MM-DD`; thiếu hoặc sai dạng thì là hôm nay. */
export function resolveMenuDate(param: string | null, today: string): string {
  return param !== null && isDateString(param) ? param : today;
}

/** Chữ trên chip trạng thái cạnh tiêu đề "Menu thứ Hai 30/11". */
export function menuStatusLabel(phase: MenuPhase, closesAt: string | null, now: Date): string {
  if (phase === 'none' || closesAt === null) return 'Chưa có menu';
  if (phase === 'draft') return 'Nháp · chưa ai thấy';
  if (phase === 'open') {
    return `Đang mở · chốt ${formatVnClock(closesAt)} · còn ${formatRemaining(closesAt, now)}`;
  }
  return `Đã chốt lúc ${formatVnClock(closesAt)}`;
}

/** Món đã hết suất: có giới hạn và số suất đã giữ chạm giới hạn. */
export function isSoldOut(item: Pick<AdminMenuItem, 'quota' | 'taken'>): boolean {
  return item.quota !== null && item.taken >= item.quota;
}

/** Cột "Đã giữ": "3 / 6", "4" (không giới hạn), "—" khi menu còn nháp. */
export function takenLabel(item: Pick<AdminMenuItem, 'quota' | 'taken'>, isDraft: boolean): string {
  if (isDraft) return '—';
  return item.quota === null ? String(item.taken) : `${item.taken} / ${item.quota}`;
}

/** Dòng phụ cạnh "Món trong menu": "· 10 món · đã giữ 23 suất" (nháp thì chỉ đếm món). */
export function menuSummaryLabel(
  items: readonly Pick<AdminMenuItem, 'taken'>[],
  isDraft: boolean,
): string {
  const dishes = `· ${items.length} món`;
  if (isDraft) return dishes;
  const taken = items.reduce((sum, item) => sum + item.taken, 0);
  return `${dishes} · đã giữ ${taken} suất`;
}
