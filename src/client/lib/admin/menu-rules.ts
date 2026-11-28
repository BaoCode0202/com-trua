import type { AdminMenuItem } from './menu-data';
import { canEditMenuDate, type MenuPhase } from './menu-phase';
import { isSoldOut } from './menu-view';

// Luật hiển thị của trang /admin/menu (thuần): khi nào publish được, khi nào sửa được món.
// Database vẫn là chốt chặn thật (MENU_EMPTY, MENU_PAST_CUTOFF, MENU_READ_ONLY); ở đây chỉ để
// admin thấy trước lý do thay vì bấm rồi mới bị từ chối.

export const PUBLISH_PAST_CUTOFF_REASON =
  'Đã quá giờ chốt của ngày này nên không publish được nữa.';
export const PUBLISH_NOTHING_ON_SALE_REASON =
  'Chưa có món nào đang bán (đang bật và còn suất). Thêm hoặc bật ít nhất một món nhé.';

type SaleFields = Pick<AdminMenuItem, 'isAvailable' | 'quota' | 'taken'>;

/** Món đang bán: đang bật và còn suất. */
export function isOnSale(item: SaleFields): boolean {
  return item.isAvailable && !isSoldOut(item);
}

/** Lý do chưa publish được menu nháp; null khi publish được. */
export function publishBlockReason(
  closesAt: string,
  items: readonly SaleFields[],
  now: Date,
): string | null {
  if (Date.parse(closesAt) <= now.getTime()) return PUBLISH_PAST_CUTOFF_REASON;
  if (!items.some(isOnSale)) return PUBLISH_NOTHING_ON_SALE_REASON;
  return null;
}

/**
 * Sửa được món trong menu (bật/tắt, giá, số suất, thêm, bỏ) khi ngày chưa qua và mâm chưa chốt.
 * Database từ chối các thay đổi đó với mã MENU_READ_ONLY.
 */
export function canEditMenuItems(menuDate: string, phase: MenuPhase | null, now: Date): boolean {
  return canEditMenuDate(menuDate, now) && phase !== 'closed';
}
