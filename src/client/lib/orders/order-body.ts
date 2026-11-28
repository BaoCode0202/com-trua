import type { CreateOrderBody, OrderStatus } from '@shared/order-api';
import type { CartData } from '@client/lib/cart/cart-store';

/**
 * Body gửi `POST /api/orders` từ mâm hiện tại: chỉ id món và số suất (giá do database tính,
 * CLAUDE.md quy tắc 2), ghi chú bỏ khoảng trắng thừa, rỗng thì không gửi.
 */
export function buildOrderBody(
  cart: Pick<CartData, 'lines' | 'note' | 'idempotencyKey'>,
  menuId: number,
): CreateOrderBody {
  const note = cart.note.trim();
  return {
    menuId,
    items: cart.lines.map((line) => ({ menuItemId: line.menuItemId, qty: line.qty })),
    ...(note ? { note } : {}),
    idempotencyKey: cart.idempotencyKey,
  };
}

/**
 * Database trả lại đơn cũ có cùng idempotency key mà đơn đó đã hết hạn hoặc bị hủy: mâm hiện tại
 * chưa thành đơn nào cả, phải lấy key mới rồi đặt lại.
 */
export function isDeadReplay(status: OrderStatus): boolean {
  return status === 'expired' || status === 'cancelled';
}
