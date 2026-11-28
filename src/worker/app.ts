import { Hono } from 'hono';
import { except } from 'hono/combine';
import { handleError, handleNotFound } from './lib/errors';
import { requireAdmin } from './middleware/admin';
import { requireAuth } from './middleware/auth';
import { createAdminRoutes } from './routes/admin';
import { healthRoute } from './routes/health';
import { adminDb, type GetAdminDb } from './services/supabase';
import type { AppEnv } from './types';

// Mọi route /api/* cần đăng nhập, trừ các đường dẫn dưới đây (PLAN mục 10).
// Webhook tự xác thực bằng HMAC (Phase 6).
const PUBLIC_PATHS = ['/api/health', '/api/webhooks/*'];

export function createApp(getDb: GetAdminDb = adminDb) {
  const app = new Hono<AppEnv>().basePath('/api');

  app.use('*', except(PUBLIC_PATHS, requireAuth(getDb)));
  app.use('/admin/*', requireAdmin(getDb));

  app.route('/health', healthRoute);
  app.route('/admin', createAdminRoutes(getDb));

  app.notFound(handleNotFound);
  app.onError(handleError);
  return app;
}
