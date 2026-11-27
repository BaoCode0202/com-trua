import { createMiddleware } from 'hono/factory';
import type { ApiFailure } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';
import { adminDb, type GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

/**
 * Chỉ cho admin đi tiếp. Đặt SAU requireAuth vì cần userId trong context.
 * Role đọc từ bảng profiles ở mỗi request, không tin thông tin trong token.
 */
export function requireAdmin(getDb: GetAdminDb = adminDb) {
  return createMiddleware<AppEnv>(async (c, next) => {
    // Phòng khi ai đó gắn middleware này mà quên requireAuth: từ chối luôn, không đoán.
    const userId: string | undefined = c.get('userId');
    if (!userId) {
      const unauthorized: ApiFailure = { error: { code: ERROR_CODES.UNAUTHORIZED } };
      return c.json(unauthorized, 401);
    }

    const { data, error } = await getDb(c.env)
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Không đọc được role trong profiles: ${error.message}`);
    }
    if (data?.role !== 'admin') {
      const forbidden: ApiFailure = { error: { code: ERROR_CODES.FORBIDDEN } };
      return c.json(forbidden, 403);
    }
    await next();
  });
}
