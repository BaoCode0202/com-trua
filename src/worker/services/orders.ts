import type { Tables } from '@shared/db.types';
import { parseRpcError } from '@shared/errors';
import type { CreateOrderBody, OrderDto } from '@shared/order-api';
import { BusinessError } from '../lib/errors';
import type { AdminDb } from './supabase';

type OrderRow = Tables<'orders'>;

interface RpcFailure {
  message: string;
}

/** Lỗi nghiệp vụ của hàm trong database thành BusinessError (kèm món hết suất nếu có). */
function throwRpcFailure(fn: string, error: RpcFailure): never {
  const parsed = parseRpcError(error.message);
  if (parsed) {
    const details = parsed.menuItemId === undefined ? undefined : { menuItemId: parsed.menuItemId };
    throw new BusinessError(parsed.code, details);
  }
  throw new Error(`Gọi ${fn} không được: ${error.message}`);
}

export function toOrderDto(order: OrderRow): OrderDto {
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    total: order.total,
    paymentExpiresAt: order.payment_expires_at,
  };
}

/**
 * Tạo đơn bằng hàm create_order (migration 001, 003): giá, phí, giữ suất và mọi giới hạn do
 * database tính. `userId` lấy từ JWT đã verify, không bao giờ từ body (CLAUDE.md quy tắc 3).
 * Cùng idempotency key thì database trả lại đơn cũ.
 */
export async function createOrder(
  db: AdminDb,
  userId: string,
  body: CreateOrderBody,
): Promise<OrderRow> {
  const { data, error } = await db.rpc('create_order', {
    p_user_id: userId,
    p_menu_id: body.menuId,
    p_items: body.items.map((item) => ({ menu_item_id: item.menuItemId, qty: item.qty })),
    // Database đổi chuỗi rỗng thành null.
    p_note: body.note ?? '',
    p_idem: body.idempotencyKey,
  });
  if (error) throwRpcFailure('create_order', error);
  return data as OrderRow;
}

/** Người dùng tự hủy đơn của mình trước giờ chốt (cancel_order, migration 006). */
export async function cancelOwnOrder(
  db: AdminDb,
  userId: string,
  orderId: string,
): Promise<OrderRow> {
  const { data, error } = await db.rpc('cancel_order', {
    p_user_id: userId,
    p_order_id: orderId,
  });
  if (error) throwRpcFailure('cancel_order', error);
  return data as OrderRow;
}
