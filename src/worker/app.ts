import { Hono } from 'hono';
import { except } from 'hono/combine';
import { handleError, handleNotFound } from './lib/errors';
import { requireAdmin } from './middleware/admin';
import { requireAuth } from './middleware/auth';
import { rateLimit } from './middleware/rate-limit';
import { createAdminRoutes } from './routes/admin';
import { healthRoute } from './routes/health';
import { createOrderRoutes } from './routes/orders';
import { adminDb, type GetAdminDb } from './services/supabase';
import type { AppEnv } from './types';

// Mọi route /api/* cần đăng nhập và bị giới hạn tần suất, trừ các đường dẫn dưới đây (PLAN mục 10).
// Webhook tự xác thực bằng HMAC (Phase 6) và không bao giờ bị rate limit.
const PUBLIC_PATHS = ['/api/health', '/api/webhooks/*'];

export function createApp(getDb: GetAdminDb = adminDb) {
  const app = new Hono<AppEnv>().basePath('/api');

  app.use('*', except(PUBLIC_PATHS, requireAuth(getDb)));
  app.use('*', except(PUBLIC_PATHS, rateLimit()));
  app.use('/admin/*', requireAdmin(getDb));

  app.route('/health', healthRoute);
  app.route('/orders', createOrderRoutes(getDb));
  app.route('/admin', createAdminRoutes(getDb));

  app.notFound(handleNotFound);
  app.onError(handleError);
  return app;
}
