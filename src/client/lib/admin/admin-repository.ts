import { supabase } from '@client/lib/supabase';
import type { DishFormValues, SettingsRow } from '@shared/admin-schemas';
import type { TablesInsert } from '@shared/db.types';
import { requireAffectedRows } from './affected-rows';
import {
  countCopyableItems,
  itemsToCopy,
  monthStartIso,
  toAdminDish,
  toAdminMenuItem,
  type AdminDish,
  type AdminMenuDay,
  type CreateMenuResult,
  type PreviousMenuRef,
} from './menu-data';

// Đọc và ghi dữ liệu admin trực tiếp qua Supabase (PLAN mục 5): RLS chỉ cho admin ghi các bảng này.
// Publish và Chốt sớm KHÔNG ở đây: đi qua Worker (hooks/admin/useAdminMenu.ts).
// Lỗi Supabase được ném nguyên (có `code` và `message`) để describeError đổi ra câu tiếng Việt.
// Lệnh sửa/xoá luôn kèm `.select('id')`: không dòng nào bị đụng thì ném NOT_FOUND (affected-rows).

const MENU_COLUMNS = 'id, menu_date, status, closes_at, published_at';
const ITEM_COLUMNS =
  'id, dish_id, price, quota, taken, is_available, sort, added_by_swap, dishes(name, tag)';
const DISH_COLUMNS = 'id, name, default_price, tag';
const SETTINGS_COLUMNS =
  'is_open, cutoff_time, payment_window, max_qty_per_order, max_orders_per_day, delivery_place, delivery_time, bank_code, bank_account_no, bank_account_name, service_fee';

async function fetchPreviousMenu(menuDate: string): Promise<PreviousMenuRef | null> {
  const { data, error } = await supabase
    .from('daily_menus')
    // Lấy từng món (kèm cờ lưu trữ) thay vì đếm: món đã lưu trữ không copy được nên không tính.
    .select('id, menu_date, daily_menu_items(added_by_swap, dishes(is_archived))')
    .lt('menu_date', menuDate)
    .order('menu_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    menuDate: data.menu_date,
    itemCount: countCopyableItems(data.daily_menu_items),
  };
}

async function fetchOrderedItemIds(itemIds: number[]): Promise<Set<number>> {
  if (itemIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from('order_items')
    .select('menu_item_id')
    .in('menu_item_id', itemIds);
  if (error) throw error;
  return new Set(data.map((row) => row.menu_item_id));
}

export async function fetchMenuDay(menuDate: string): Promise<AdminMenuDay> {
  const [menuResult, previousMenu] = await Promise.all([
    supabase.from('daily_menus').select(MENU_COLUMNS).eq('menu_date', menuDate).maybeSingle(),
    fetchPreviousMenu(menuDate),
  ]);
  if (menuResult.error) throw menuResult.error;
  const row = menuResult.data;
  if (!row) return { menu: null, items: [], previousMenu };

  const itemsResult = await supabase
    .from('daily_menu_items')
    .select(ITEM_COLUMNS)
    .eq('menu_id', row.id)
    .order('sort')
    .order('id');
  if (itemsResult.error) throw itemsResult.error;
  const ordered = await fetchOrderedItemIds(itemsResult.data.map((item) => item.id));

  return {
    menu: {
      id: row.id,
      menuDate: row.menu_date,
      status: row.status,
      closesAt: row.closes_at,
      publishedAt: row.published_at,
    },
    items: itemsResult.data.map((item) => toAdminMenuItem(item, ordered)),
    previousMenu,
  };
}

/** Thư viện món: `archived` false là các món đang dùng, true là các món đã lưu trữ. Xếp theo tên. */
async function fetchDishes(archived: boolean): Promise<AdminDish[]> {
  const { data, error } = await supabase
    .from('dishes')
    .select(DISH_COLUMNS)
    .eq('is_archived', archived)
    .order('name');
  if (error) throw error;
  return data.map(toAdminDish);
}

export function fetchDishLibrary(): Promise<AdminDish[]> {
  return fetchDishes(false);
}

export function fetchArchivedDishes(): Promise<AdminDish[]> {
  return fetchDishes(true);
}

/** Tạo menu nháp (trống) cho một ngày, trả về id của menu mới. */
export async function createMenu(menuDate: string): Promise<number> {
  // `closes_at` để trống: trigger set_menu_closes_at (001) tự tính = ngày + giờ chốt trong Cài đặt,
  // theo giờ VN. Kiểu sinh tự động bắt buộc cột này (NOT NULL) nên phải ép kiểu.
  const newMenu = { menu_date: menuDate } as TablesInsert<'daily_menus'>;
  const created = await supabase.from('daily_menus').insert(newMenu).select('id').single();
  if (created.error) throw created.error;
  return created.data.id;
}

/**
 * Tạo menu rồi (nếu có `copyFromMenuId`) chép món từ menu đó. Tạo lỗi thì ném lỗi; tạo được mà
 * chép lỗi thì KHÔNG ném: trả kết quả `failed` để giao diện báo đúng là menu đã có, còn món thì
 * bấm "Copy menu hôm trước" lại.
 */
export async function createMenuDay(
  menuDate: string,
  copyFromMenuId: number | null,
): Promise<CreateMenuResult> {
  const menuId = await createMenu(menuDate);
  if (copyFromMenuId === null) return { menuId, copy: { status: 'skipped' } };
  try {
    const count = await copyMenuItems(copyFromMenuId, menuId);
    return { menuId, copy: { status: 'copied', count } };
  } catch (error) {
    return { menuId, copy: { status: 'failed', error } };
  }
}

/**
 * Chép món (giá, số suất, bật/tắt; bỏ món đã lưu trữ) từ menu `fromMenuId` sang menu `toMenuId`
 * đã có sẵn. Trả về số món đã chép (0 khi menu cũ không còn món nào chép được).
 */
export async function copyMenuItems(fromMenuId: number, toMenuId: number): Promise<number> {
  const source = await supabase
    .from('daily_menu_items')
    .select('dish_id, price, quota, is_available, sort, added_by_swap, dishes(is_archived)')
    .eq('menu_id', fromMenuId);
  if (source.error) throw source.error;
  const rows = itemsToCopy(source.data, toMenuId);
  if (rows.length === 0) return 0;
  const inserted = await supabase.from('daily_menu_items').insert(rows);
  if (inserted.error) throw inserted.error;
  return rows.length;
}

/**
 * Xoá menu nháp (món của nó xoá theo). Database chỉ cho xoá menu nháp từ hôm nay trở đi
 * (MENU_NOT_DRAFT, MENU_READ_ONLY).
 */
export async function deleteDraftMenu(menuId: number): Promise<void> {
  const { data, error } = await supabase.from('daily_menus').delete().eq('id', menuId).select('id');
  if (error) throw error;
  requireAffectedRows(data);
}

export async function addMenuItem(menuId: number, dish: AdminDish, sort: number): Promise<void> {
  const { error } = await supabase
    .from('daily_menu_items')
    .insert({ menu_id: menuId, dish_id: dish.id, price: dish.defaultPrice, sort });
  if (error) throw error;
}

export interface MenuItemPatch {
  price?: number;
  quota?: number | null;
  isAvailable?: boolean;
}

export async function updateMenuItem(itemId: number, patch: MenuItemPatch): Promise<void> {
  const { data, error } = await supabase
    .from('daily_menu_items')
    .update({
      ...(patch.price !== undefined && { price: patch.price }),
      ...(patch.quota !== undefined && { quota: patch.quota }),
      ...(patch.isAvailable !== undefined && { is_available: patch.isAvailable }),
    })
    .eq('id', itemId)
    .select('id');
  if (error) throw error;
  requireAffectedRows(data);
}

/** Bỏ món khỏi menu. Món đã có người đặt thì database từ chối (khóa ngoại từ order_items). */
export async function removeMenuItem(itemId: number): Promise<void> {
  const { data, error } = await supabase
    .from('daily_menu_items')
    .delete()
    .eq('id', itemId)
    .select('id');
  if (error) throw error;
  requireAffectedRows(data);
}

/** Thêm món mới (`id` null) hoặc sửa món trong thư viện. */
export async function saveDish(id: number | null, values: DishFormValues): Promise<void> {
  const row = { name: values.name, default_price: values.defaultPrice, tag: values.tag };
  if (id === null) {
    const { error } = await supabase.from('dishes').insert(row);
    if (error) throw error;
    return;
  }
  await updateDish(id, row);
}

async function updateDish(
  id: number,
  patch: { name?: string; default_price?: number; tag?: string | null; is_archived?: boolean },
): Promise<void> {
  const { data, error } = await supabase.from('dishes').update(patch).eq('id', id).select('id');
  if (error) throw error;
  requireAffectedRows(data);
}

/** Lưu trữ món: ẩn khỏi thư viện; menu cũ vẫn giữ món đó. */
export function archiveDish(id: number): Promise<void> {
  return updateDish(id, { is_archived: true });
}

/** Đưa món đã lưu trữ trở lại thư viện. */
export function restoreDish(id: number): Promise<void> {
  return updateDish(id, { is_archived: false });
}

export async function fetchSettings(): Promise<SettingsRow> {
  const { data, error } = await supabase.from('settings').select(SETTINGS_COLUMNS).single();
  if (error) throw error;
  return data;
}

export async function saveSettings(row: SettingsRow): Promise<void> {
  const { data, error } = await supabase
    .from('settings')
    .update({ ...row, updated_at: new Date().toISOString() })
    .eq('id', true)
    .select('id');
  if (error) throw error;
  requireAffectedRows(data);
}

/** Số giao dịch tiền vào từ đầu tháng (giờ VN), để so với hạn mức gói SePay (PLAN mục 15.8). */
export async function fetchMonthlyIncomingCount(now: Date): Promise<number> {
  const { count, error } = await supabase
    .from('bank_transactions')
    .select('sepay_id', { count: 'exact', head: true })
    .gte('created_at', monthStartIso(now));
  if (error) throw error;
  return count ?? 0;
}
