import type { AdminMenuDto } from '@shared/admin-api';
import { vnDateOf } from '@shared/time';

// Kiểu dữ liệu và hàm đổi dữ liệu (thuần, không gọi mạng) cho trang admin /admin/menu.

export type AdminMenu = AdminMenuDto;

/** Một món trong menu của ngày. */
export interface AdminMenuItem {
  id: number;
  dishId: number;
  name: string;
  tag: string | null;
  /** Giá hôm nay (đồng). */
  price: number;
  /** null = không giới hạn suất. */
  quota: number | null;
  /** Số suất đang giữ (đơn chờ trả + đã trả). */
  taken: number;
  isAvailable: boolean;
  sort: number;
  /** Đã từng có người đặt: chỉ tắt được, không bỏ khỏi menu (PLAN mục 15.6). */
  hasOrders: boolean;
  /** Món thêm vào chỉ để admin đổi món (migration 016): không bán, không chép sang ngày khác. */
  isSwapOnly: boolean;
}

/** Một món trong thư viện món. */
export interface AdminDish {
  id: number;
  name: string;
  defaultPrice: number;
  tag: string | null;
}

/** Menu gần nhất trước ngày đang xem, để "Copy menu hôm trước". */
export interface PreviousMenuRef {
  id: number;
  menuDate: string;
  /** Số món copy được: không tính món đã lưu trữ. */
  itemCount: number;
}

/** Kết quả bước chép món khi tạo menu mới từ menu cũ. */
export type MenuCopyOutcome =
  | { status: 'skipped' }
  | { status: 'copied'; count: number }
  | { status: 'failed'; error: unknown };

/**
 * Tạo menu xong mới chép món: chép lỗi thì menu nháp vẫn còn (trống), nên báo riêng hai bước
 * thay vì báo "chưa tạo được menu".
 */
export interface CreateMenuResult {
  menuId: number;
  copy: MenuCopyOutcome;
}

/** Toàn bộ dữ liệu trang /admin/menu cho một ngày. */
export interface AdminMenuDay {
  /** null = ngày này chưa có menu. */
  menu: AdminMenu | null;
  items: AdminMenuItem[];
  previousMenu: PreviousMenuRef | null;
}

export interface MenuItemRow {
  id: number;
  dish_id: number;
  price: number;
  quota: number | null;
  taken: number;
  is_available: boolean;
  sort: number;
  added_by_swap: boolean;
  dishes: { name: string; tag: string | null } | null;
}

export function toAdminMenuItem(
  row: MenuItemRow,
  orderedItemIds: ReadonlySet<number>,
): AdminMenuItem {
  return {
    id: row.id,
    dishId: row.dish_id,
    name: row.dishes?.name ?? '',
    tag: row.dishes?.tag ?? null,
    price: row.price,
    quota: row.quota,
    taken: row.taken,
    isAvailable: row.is_available,
    sort: row.sort,
    hasOrders: orderedItemIds.has(row.id),
    isSwapOnly: row.added_by_swap,
  };
}

export interface CopySourceRow extends CopyableRow {
  dish_id: number;
  price: number;
  quota: number | null;
  is_available: boolean;
  sort: number;
}

export interface MenuItemInsert {
  menu_id: number;
  dish_id: number;
  price: number;
  quota: number | null;
  is_available: boolean;
  sort: number;
}

/** Phần của một dòng món cần để biết có chép được không. */
export interface CopyableRow {
  /** Món chỉ để đổi món (migration 016): không chép. */
  added_by_swap: boolean;
  dishes: { is_archived: boolean } | null;
}

/** Chép được khi món còn trong thư viện (chưa lưu trữ) và không phải món chỉ để đổi món. */
function isCopyable(row: CopyableRow): boolean {
  return row.dishes !== null && !row.dishes.is_archived && !row.added_by_swap;
}

/** Số món của một menu chép được sang ngày khác (nút "Copy menu hôm trước"). */
export function countCopyableItems(rows: readonly CopyableRow[]): number {
  return rows.filter(isCopyable).length;
}

/** Các dòng chép sang menu mới: giữ món, giá, số suất, bật/tắt; bỏ món đã lưu trữ. */
export function itemsToCopy(rows: readonly CopySourceRow[], menuId: number): MenuItemInsert[] {
  return rows.filter(isCopyable).map((row) => ({
    menu_id: menuId,
    dish_id: row.dish_id,
    price: row.price,
    quota: row.quota,
    is_available: row.is_available,
    sort: row.sort,
  }));
}

export interface DishRow {
  id: number;
  name: string;
  default_price: number;
  tag: string | null;
}

export function toAdminDish(row: DishRow): AdminDish {
  return { id: row.id, name: row.name, defaultPrice: row.default_price, tag: row.tag };
}

/** Thứ tự cho món vừa thêm: xếp cuối menu. */
export function nextSortValue(items: readonly { sort: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.sort), 0) + 1;
}

/** 00:00 ngày 1 của tháng hiện tại theo giờ Việt Nam, dạng ISO có múi giờ +07:00. */
export function monthStartIso(now: Date): string {
  const [year, month] = vnDateOf(now).split('-');
  return `${year}-${month}-01T00:00:00+07:00`;
}
