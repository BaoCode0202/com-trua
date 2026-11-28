import type { AdminMenuDto } from '@shared/admin-api';
import type { Tables } from '@shared/db.types';
import { errorCodeFromRpcMessage } from '@shared/errors';
import { buildMenuPublishedMessage } from '../lib/discord-messages';
import { BusinessError } from '../lib/errors';
import { postToDiscord } from './discord';
import type { AdminDb } from './supabase';

type MenuRow = Tables<'daily_menus'>;
type MenuRpc = 'publish_menu' | 'close_menu_early';

/** Gọi hàm Publish/Chốt sớm trong database (migration 007). Lỗi nghiệp vụ thành BusinessError. */
export async function runMenuRpc(db: AdminDb, fn: MenuRpc, menuId: number): Promise<MenuRow> {
  const { data, error } = await db.rpc(fn, { p_menu_id: menuId });
  if (error) {
    const code = errorCodeFromRpcMessage(error.message);
    if (code) throw new BusinessError(code);
    throw new Error(`Gọi ${fn} không được: ${error.message}`);
  }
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
