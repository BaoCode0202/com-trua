import { Hono, type Context } from 'hono';
import type { AdminMenuDto } from '@shared/admin-api';
import {
  adminCancelBodySchema,
  adminSwapBodySchema,
  acceptSuspectBodySchema,
  assignTransactionBodySchema,
  dismissSuspectBodySchema,
  ignoreTransactionBodySchema,
  manualRefundBodySchema,
  type AcceptSuspectDto,
  type AssignTransactionDto,
  type DismissSuspectDto,
  type IgnoreTransactionDto,
  type RefundDto,
} from '@shared/admin-operations';
import type { ApiFailure, ApiSuccess } from '@shared/api';
import { ERROR_CODES } from '@shared/errors';
import { orderIdSchema, type OrderDto } from '@shared/order-api';
import { runInBackground } from '../lib/background';
import {
  acceptSuspectTransaction,
  adminCancelOrder,
  adminSwapOrderItem,
  assignTransaction,
  dismissSuspectTransaction,
  ignoreUnmatchedTransaction,
  markRefundDone,
  refundUnmatchedTransaction,
  toRefundDto,
} from '../services/admin-operations';
import {
  announceDelivered,
  announceMenuPublished,
  runMenuRpc,
  toAdminMenuDto,
} from '../services/menus';
import { toOrderDto } from '../services/orders';
import type { GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

const POSITIVE_ID = /^[1-9]\d{0,15}$/;
/** Id giao dịch SePay; giao dịch giả lập (scripts/sepay-simulate.mjs) mang id âm. */
const SEPAY_ID = /^-?[1-9]\d{0,15}$/;

function parseId(raw: string, pattern: RegExp): number | null {
  if (!pattern.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

function badRequest(c: Context<AppEnv>) {
  const body: ApiFailure = { error: { code: ERROR_CODES.BAD_REQUEST } };
  return c.json(body, 400);
}

function ok<T>(c: Context<AppEnv>, data: T) {
  const body: ApiSuccess<T> = { data };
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
 * Body không bắt buộc: không gửi gì thì coi như `{}`; gửi mà hỏng (VD JSON bị cắt giữa chừng) thì
 * trả null để schema từ chối, chứ không lặng lẽ bỏ phần ghi chú.
 */
async function readOptionalJson(c: Context<AppEnv>): Promise<unknown> {
  const text = await c.req.text();
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * API admin (PLAN mục 10). Gắn dưới `/api/admin`, sau middleware auth, rate limit và admin của app.
 * Lỗi nghiệp vụ (BusinessError) do handleError trả về theo khuôn `{ error: { code } }`.
 */
export function createAdminRoutes(getDb: GetAdminDb) {
  return (
    new Hono<AppEnv>()
      .post('/menus/:id/publish', async (c) => {
        const menuId = parseId(c.req.param('id'), POSITIVE_ID);
        if (menuId === null) return badRequest(c);

        const db = getDb(c.env);
        const menu = await runMenuRpc(db, 'publish_menu', menuId);
        runInBackground(c, announceMenuPublished(db, c.env, menu));
        return ok<AdminMenuDto>(c, toAdminMenuDto(menu));
      })
      .post('/menus/:id/close', async (c) => {
        const menuId = parseId(c.req.param('id'), POSITIVE_ID);
        if (menuId === null) return badRequest(c);

        // Tin "Đã chốt mâm" do cron gửi khi chuyển menu sang 'closed' (Phase 9), như chốt đúng giờ.
        const menu = await runMenuRpc(getDb(c.env), 'close_menu_early', menuId);
        return ok<AdminMenuDto>(c, toAdminMenuDto(menu));
      })
      .post('/menus/:id/delivered', async (c) => {
        const menuId = parseId(c.req.param('id'), POSITIVE_ID);
        if (menuId === null) return badRequest(c);

        const menu = await runMenuRpc(getDb(c.env), 'mark_menu_delivered', menuId);
        runInBackground(c, announceDelivered(c.env));
        return ok<AdminMenuDto>(c, toAdminMenuDto(menu));
      })
      // Admin hủy đơn bất kỳ, hoàn cả phí; ghi chú lý do (VD "quán báo hết món").
      .post('/orders/:id/cancel', async (c) => {
        const orderId = orderIdSchema.safeParse(c.req.param('id'));
        const body = adminCancelBodySchema.safeParse(await readOptionalJson(c));
        if (!orderId.success || !body.success) return badRequest(c);

        const order = await adminCancelOrder(getDb(c.env), orderId.data, body.data.note);
        return ok<OrderDto>(c, toOrderDto(order));
      })
      // Quán báo hết món: admin đổi món trên một dòng của đơn, tiền đơn giữ nguyên (Phase 11).
      .post('/orders/:id/swap', async (c) => {
        const orderId = orderIdSchema.safeParse(c.req.param('id'));
        const body = adminSwapBodySchema.safeParse(await readJson(c));
        if (!orderId.success || !body.success) return badRequest(c);

        const order = await adminSwapOrderItem(
          getDb(c.env),
          c.get('userId'),
          orderId.data,
          body.data,
        );
        return ok<OrderDto>(c, toOrderDto(order));
      })
      .post('/transactions/:sepayId/assign', async (c) => {
        const sepayId = parseId(c.req.param('sepayId'), SEPAY_ID);
        const body = assignTransactionBodySchema.safeParse(await readJson(c));
        if (sepayId === null || !body.success) return badRequest(c);

        const result = await assignTransaction(getDb(c.env), sepayId, body.data.orderCode);
        return ok<AssignTransactionDto>(c, { result });
      })
      .post('/transactions/:sepayId/refund', async (c) => {
        const sepayId = parseId(c.req.param('sepayId'), SEPAY_ID);
        const body = manualRefundBodySchema.safeParse(await readJson(c));
        if (sepayId === null || !body.success) return badRequest(c);

        const refund = await refundUnmatchedTransaction(getDb(c.env), sepayId, body.data);
        return ok<RefundDto>(c, toRefundDto(refund));
      })
      .post('/transactions/:sepayId/ignore', async (c) => {
        const sepayId = parseId(c.req.param('sepayId'), SEPAY_ID);
        const body = ignoreTransactionBodySchema.safeParse(await readJson(c));
        if (sepayId === null || !body.success) return badRequest(c);

        await ignoreUnmatchedTransaction(getDb(c.env), sepayId, body.data.note);
        return ok<IgnoreTransactionDto>(c, { sepayId, matchStatus: 'ignored' });
      })
      // Giao dịch nghi trùng (migration 013, 014): "Ghi nhận" khi đúng là khoản khác.
      // Cả hai bắt buộc lý do; database lưu admin đã bấm (id từ JWT đã verify, không lấy từ body).
      .post('/suspects/:sepayId/accept', async (c) => {
        const sepayId = parseId(c.req.param('sepayId'), SEPAY_ID);
        const body = acceptSuspectBodySchema.safeParse(await readJson(c));
        if (sepayId === null || !body.success) return badRequest(c);

        const result = await acceptSuspectTransaction(getDb(c.env), {
          sepayId,
          adminId: c.get('userId'),
          note: body.data.note,
        });
        return ok<AcceptSuspectDto>(c, { result });
      })
      // "Bỏ qua" khi đúng là trùng.
      .post('/suspects/:sepayId/dismiss', async (c) => {
        const sepayId = parseId(c.req.param('sepayId'), SEPAY_ID);
        const body = dismissSuspectBodySchema.safeParse(await readJson(c));
        if (sepayId === null || !body.success) return badRequest(c);

        await dismissSuspectTransaction(getDb(c.env), {
          sepayId,
          adminId: c.get('userId'),
          note: body.data.note,
        });
        return ok<DismissSuspectDto>(c, { sepayId, resolution: 'dismissed' });
      })
      .post('/refunds/:id/done', async (c) => {
        const refundId = parseId(c.req.param('id'), POSITIVE_ID);
        if (refundId === null) return badRequest(c);

        const refund = await markRefundDone(getDb(c.env), refundId);
        return ok<RefundDto>(c, toRefundDto(refund));
      })
  );
}
