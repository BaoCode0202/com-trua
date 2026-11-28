import { vnDateOf } from '@shared/time';

// Logic thuần của trang "Mâm hôm nay" (PLAN mục 15.2), tách khỏi React để test được.

/** Còn từ chừng này suất trở xuống thì hiện chip "Còn N suất · nhanh tay nhé!". */
export const LOW_STOCK_THRESHOLD = 3;

/** Các cột Cài đặt mà khách chưa đăng nhập cũng đọc được (migration 004). */
export interface PublicSettings {
  isOpen: boolean;
  maxQtyPerOrder: number;
  maxOrdersPerDay: number;
  /** Phí dịch vụ mỗi đơn (đồng), 0 = không thu. */
  serviceFee: number;
  /** Hạn thanh toán (phút) tính từ lúc đặt; giờ chốt tới trước thì theo giờ chốt. */
  paymentWindowMinutes: number;
  /** Giờ cơm tới, "HH:MM" giờ VN; null nếu chưa đặt. */
  deliveryTime: string | null;
}

export interface PublicMenu {
  id: number;
  /** "YYYY-MM-DD" theo giờ VN. */
  menuDate: string;
  status: 'published' | 'closed';
  /** Giờ chốt, ISO. */
  closesAt: string;
}

export interface PublicMenuItem {
  /** Id của món trong menu (daily_menu_items.id), dùng khi đặt đơn. */
  id: number;
  name: string;
  tag: string | null;
  /** Giá hôm nay (đồng). */
  price: number;
  /** null = không giới hạn suất. */
  quota: number | null;
  /** Số suất đã có người giữ. */
  taken: number;
  isAvailable: boolean;
}

/**
 * - `open`: đang nhận đơn.
 * - `closed`: đã qua giờ chốt (kể cả khi cron chưa kịp đổi trạng thái sang 'closed').
 * - `none`: hôm nay chưa có mâm.
 * - `shop-closed`: quán tắt nhận đơn trong Cài đặt.
 */
export type HomePhase = 'open' | 'closed' | 'none' | 'shop-closed';

function isOpenAt(menu: PublicMenu, now: Date): boolean {
  return menu.status === 'published' && Date.parse(menu.closesAt) > now.getTime();
}

/**
 * Menu để hiện (PLAN mục 15.2): menu đang mở có giờ chốt sớm nhất (có thể là menu ngày mai đã
 * publish sẵn); không có thì menu của hôm nay để hiện trạng thái đã chốt; không có nữa thì null.
 */
export function pickHomeMenu(menus: readonly PublicMenu[], now: Date): PublicMenu | null {
  const openMenus = menus
    .filter((menu) => isOpenAt(menu, now))
    .sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));
  if (openMenus.length > 0) return openMenus[0];

  const today = vnDateOf(now);
  return menus.find((menu) => menu.menuDate === today) ?? null;
}

export function homePhase(
  settings: Pick<PublicSettings, 'isOpen'>,
  menu: PublicMenu | null,
  now: Date,
): HomePhase {
  if (!settings.isOpen) return 'shop-closed';
  if (!menu) return 'none';
  return isOpenAt(menu, now) ? 'open' : 'closed';
}

export interface ItemStock {
  /** Số suất còn lại; null = không giới hạn. */
  remaining: number | null;
  /** Hết suất hoặc admin tắt món: hiện dấu "HẾT MẤT RỒI". */
  isSoldOut: boolean;
  /** Còn ít (≤ LOW_STOCK_THRESHOLD): hiện chip "nhanh tay nhé". */
  isLow: boolean;
}

export function itemStock(
  item: Pick<PublicMenuItem, 'quota' | 'taken' | 'isAvailable'>,
): ItemStock {
  const remaining = item.quota === null ? null : Math.max(0, item.quota - item.taken);
  const isSoldOut = !item.isAvailable || remaining === 0;
  const isLow = !isSoldOut && remaining !== null && remaining <= LOW_STOCK_THRESHOLD;
  return { remaining, isSoldOut, isLow };
}
