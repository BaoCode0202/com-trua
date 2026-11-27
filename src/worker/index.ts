import { createApp } from './app';

export const app = createApp();

export default {
  fetch: app.fetch,
  // Cron `*/5` đã khai trong wrangler.jsonc; logic thật làm ở Phase 9 (PLAN mục 12).
  scheduled() {},
} satisfies ExportedHandler<Env>;
