import { Hono, type Context } from 'hono';
import type { AdminMenuDto } from '@shared/admin-api';
import type { ApiFailure, ApiSuccess } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';
import { runInBackground } from '../lib/background';
import { announceMenuPublished, runMenuRpc, toAdminMenuDto } from '../services/menus';
import type { GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

const MENU_ID = /^[1-9]\d{0,15}$/;

function parseMenuId(raw: string): number | null {
  if (!MENU_ID.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function badRequest(c: Context<AppEnv>) {
  const body: ApiFailure = { error: { code: ERROR_CODES.BAD_REQUEST } };
  return c.json(body, 400);
}

function menuResponse(c: Context<AppEnv>, menu: AdminMenuDto) {
  const body: ApiSuccess<AdminMenuDto> = { data: menu };
  return c.json(body);
}

/**
 * API admin (PLAN mục 10). Gắn dưới `/api/admin`, sau middleware auth và admin của app.
 * Lỗi nghiệp vụ (BusinessError) do handleError trả về theo khuôn `{ error: { code } }`.
 */
export function createAdminRoutes(getDb: GetAdminDb) {
  return new Hono<AppEnv>()
    .post('/menus/:id/publish', async (c) => {
      const menuId = parseMenuId(c.req.param('id'));
      if (menuId === null) return badRequest(c);

      const db = getDb(c.env);
      const menu = await runMenuRpc(db, 'publish_menu', menuId);
      runInBackground(c, announceMenuPublished(db, c.env, menu));
      return menuResponse(c, toAdminMenuDto(menu));
    })
    .post('/menus/:id/close', async (c) => {
      const menuId = parseMenuId(c.req.param('id'));
      if (menuId === null) return badRequest(c);

      // Tin "Đã chốt mâm" do cron gửi khi chuyển menu sang 'closed' (Phase 9), như chốt đúng giờ.
      const menu = await runMenuRpc(getDb(c.env), 'close_menu_early', menuId);
      return menuResponse(c, toAdminMenuDto(menu));
    });
}
