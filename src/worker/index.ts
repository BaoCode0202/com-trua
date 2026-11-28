import { createApp } from './app';
import { runScheduledJobs } from './services/scheduled';

export const app = createApp();

export default {
  fetch: app.fetch,
  // Cron `*/5` khai trong wrangler.jsonc (PLAN mục 12).
  scheduled(controller, env, ctx) {
    ctx.waitUntil(runScheduledJobs(env, controller.scheduledTime));
  },
} satisfies ExportedHandler<Env>;
