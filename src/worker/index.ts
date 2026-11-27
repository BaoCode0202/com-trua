import { Hono } from 'hono';
import { handleError, handleNotFound } from './lib/errors';
import { healthRoute } from './routes/health';

export const app = new Hono<{ Bindings: Env }>().basePath('/api');

app.route('/health', healthRoute);
app.notFound(handleNotFound);
app.onError(handleError);

export default {
  fetch: app.fetch,
  // Cron `*/5` đã khai trong wrangler.jsonc; logic thật làm ở Phase 9 (PLAN mục 12).
  scheduled() {},
} satisfies ExportedHandler<Env>;
