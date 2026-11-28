import { Hono, type Context } from 'hono';
import type { ApiFailure, ApiSuccess } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';
import { createOrderBodySchema, orderIdSchema, type OrderDto } from '@shared/order-api';
import { cancelOwnOrder, createOrder, toOrderDto } from '../services/orders';
import type { GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

function badRequest(c: Context<AppEnv>) {
  const body: ApiFailure = { error: { code: ERROR_CODES.BAD_REQUEST } };
  return c.json(body, 400);
}

function orderResponse(c: Context<AppEnv>, order: OrderDto) {
  const body: ApiSuccess<OrderDto> = { data: order };
  return c.json(body);
}

async function readJson(c: Context<AppEnv>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
}

/**
 * Đặt và hủy đơn của chính mình (PLAN mục 10). Gắn dưới `/api/orders`, sau middleware auth và
 * rate limit `ORDER_LIMITER` của app. Lỗi nghiệp vụ do handleError trả theo khuôn `{ error }`.
 */
export function createOrderRoutes(getDb: GetAdminDb) {
  return new Hono<AppEnv>()
    .post('/', async (c) => {
      const parsed = createOrderBodySchema.safeParse(await readJson(c));
      if (!parsed.success) return badRequest(c);

      const order = await createOrder(getDb(c.env), c.get('userId'), parsed.data);
      return orderResponse(c, toOrderDto(order));
    })
    .post('/:id/cancel', async (c) => {
      const parsed = orderIdSchema.safeParse(c.req.param('id'));
      if (!parsed.success) return badRequest(c);

      const order = await cancelOwnOrder(getDb(c.env), c.get('userId'), parsed.data);
      return orderResponse(c, toOrderDto(order));
    });
}
