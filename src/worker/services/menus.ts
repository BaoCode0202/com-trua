import type { AdminMenuDto } from '@shared/admin-api';
import type { Tables } from '@shared/db.types';
import { buildDeliveredMessage, buildMenuPublishedMessage } from '../lib/discord-messages';
import { throwRpcFailure } from '../lib/rpc-error';
import { postToDiscord } from './discord';
import type { AdminDb } from './supabase';

type MenuRow = Tables<'daily_menus'>;
type MenuRpc = 'publish_menu' | 'close_menu_early' | 'mark_menu_delivered';

/** Gọi hàm Publish/Chốt sớm/Cơm đã tới trong database (007, 012). Lỗi nghiệp vụ thành BusinessError. */
export async function runMenuRpc(db: AdminDb, fn: MenuRpc, menuId: number): Promise<MenuRow> {
  const { data, error } = await db.rpc(fn, { p_menu_id: menuId });
  if (error) throwRpcFailure(fn, error);
  return data as MenuRow;
}

export function toAdminMenuDto(menu: MenuRow): AdminMenuDto {
  return {
    id: menu.id,
    menuDate: menu.menu_date,
    status: menu.status,
    closesAt: menu.closes_at,
    publishedAt: menu.published_at,
  };
}

async function loadAvailableItems(db: AdminDb, menuId: number) {
  const { data, error } = await db
    .from('daily_menu_items')
    .select('price, dishes(name)')
    .eq('menu_id', menuId)
    .eq('is_available', true)
    .order('sort');
  if (error) throw new Error(`Không đọc được món của menu ${menuId}: ${error.message}`);
  return (data ?? []).flatMap((row) =>
    row.dishes ? [{ name: row.dishes.name, price: row.price }] : [],
  );
}

/**
 * Báo "mâm đã mở" lên kênh chung. Chạy nền sau khi publish xong; mọi lỗi chỉ ghi cảnh báo,
 * không làm hỏng việc publish (CLAUDE.md quy tắc 8).
 */
export async function announceMenuPublished(db: AdminDb, env: Env, menu: MenuRow): Promise<void> {
  try {
    if (!env.DISCORD_WEBHOOK_PUBLIC) {
      await postToDiscord(undefined, '');
      return;
    }
    const items = await loadAvailableItems(db, menu.id);
    const content = buildMenuPublishedMessage({
      menuDate: menu.menu_date,
      closesAt: menu.closes_at,
      items,
      appUrl: env.APP_URL,
    });
    await postToDiscord(env.DISCORD_WEBHOOK_PUBLIC, content);
  } catch (error) {
    console.warn('Không báo được menu mới lên Discord:', error);
  }
}

/** Báo `#com-trua` cơm đã tới (PLAN mục 13). Chạy nền; lỗi chỉ ghi cảnh báo, chưa có webhook thì bỏ qua. */
export async function announceDelivered(env: Env): Promise<void> {
  try {
    await postToDiscord(env.DISCORD_WEBHOOK_PUBLIC, buildDeliveredMessage());
  } catch (error) {
    console.warn('Không gửi được tin cơm đã tới:', error instanceof Error ? error.name : error);
  }
}
