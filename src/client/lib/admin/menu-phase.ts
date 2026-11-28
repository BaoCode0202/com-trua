import { vnDateOf } from '@shared/time';

/**
 * Trạng thái hiển thị của menu một ngày ở trang admin:
 * - `none`: ngày đó chưa có menu.
 * - `draft`: nháp, chưa ai thấy.
 * - `open`: đã publish và chưa tới giờ chốt.
 * - `closed`: đã qua giờ chốt (kể cả khi cron chưa kịp chuyển trạng thái sang 'closed').
 */
export type MenuPhase = 'none' | 'draft' | 'open' | 'closed';

export interface MenuPhaseInput {
  status: 'draft' | 'published' | 'closed';
  /** Giờ chốt, ISO. */
  closesAt: string;
}

export function menuPhase(menu: MenuPhaseInput | null, now: Date): MenuPhase {
  if (!menu) return 'none';
  if (menu.status === 'draft') return 'draft';
  if (menu.status === 'published' && new Date(menu.closesAt).getTime() > now.getTime())
    return 'open';
  return 'closed';
}

/** Chỉ sửa menu từ hôm nay trở đi (giờ Việt Nam); ngày đã qua chỉ xem. */
export function canEditMenuDate(menuDate: string, now: Date): boolean {
  return menuDate >= vnDateOf(now);
}
