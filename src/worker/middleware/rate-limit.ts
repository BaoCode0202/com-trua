import { createMiddleware } from 'hono/factory';
import type { ApiFailure } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';
import type { AppEnv } from '../types';

/** Tên binding Workers Rate Limiting khai trong wrangler.jsonc (PLAN mục 10). */
export type LimiterName = 'ORDER_LIMITER' | 'API_LIMITER';

const ORDERS_PATH = '/api/orders';

const warnedMissing = new Set<LimiterName>();

function warnMissingOnce(name: LimiterName): void {
  if (warnedMissing.has(name)) return;
  warnedMissing.add(name);
  console.warn(`Thiếu binding ${name}: API đang chạy không giới hạn tần suất.`);
}

/** Tạo và hủy đơn: 5 lần/phút. Phần còn lại của API (kể cả admin): 60 lần/phút. */
export function limiterForPath(path: string): LimiterName {
  return path === ORDERS_PATH || path.startsWith(`${ORDERS_PATH}/`)
    ? 'ORDER_LIMITER'
    : 'API_LIMITER';
}

/**
 * Giới hạn số lần gọi theo email của người dùng, mỗi request đếm đúng một lần vào binding hợp với
 * đường dẫn. Đặt SAU requireAuth vì cần email trong context. Quá giới hạn thì 429 RATE_LIMITED.
 * Binding lỗi (hiếm) thì cho đi tiếp và ghi cảnh báo: chặn nhầm người dùng thật tệ hơn bỏ lỡ một
 * lần đếm.
 */
export function rateLimit(pickLimiter: (path: string) => LimiterName = limiterForPath) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const name = pickLimiter(c.req.path);
    // wrangler.jsonc luôn khai đủ hai binding này; thiếu (unit test, cấu hình sai) thì cho qua
    // nhưng ghi cảnh báo một lần, để không lặng lẽ mất giới hạn trên production.
    const limiter: RateLimit | undefined = c.env?.[name];
    if (!limiter) {
      warnMissingOnce(name);
      return next();
    }

    let outcome: RateLimitOutcome;
    try {
      outcome = await limiter.limit({ key: c.get('email') });
    } catch (error) {
      console.warn(`Rate limit ${name} lỗi, cho qua:`, error instanceof Error ? error.name : error);
      return next();
    }
    if (!outcome.success) {
      const body: ApiFailure = { error: { code: ERROR_CODES.RATE_LIMITED } };
      return c.json(body, 429);
    }
    return next();
  });
}
