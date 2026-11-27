import { Hono } from 'hono';
import type { ApiSuccess } from '@shared/api';

export interface HealthStatus {
  ok: true;
}

// Công khai, không cần đăng nhập (PLAN mục 10).
export const healthRoute = new Hono<{ Bindings: Env }>().get('/', (c) => {
  const body: ApiSuccess<HealthStatus> = { data: { ok: true } };
  return c.json(body);
});
