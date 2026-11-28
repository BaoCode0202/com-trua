import type { CreateOrderBody, OrderDto } from '@shared/order-api';
import { postApi } from '@client/lib/api';

// Ghi đơn đi qua Worker (CLAUDE.md quy tắc 3): Worker lấy user từ JWT, giá do database tính.

export function createOrder(body: CreateOrderBody, accessToken: string | undefined) {
  return postApi<OrderDto>('/orders', accessToken, body);
}

export function cancelOrder(orderId: string, accessToken: string | undefined) {
  return postApi<OrderDto>(`/orders/${encodeURIComponent(orderId)}/cancel`, accessToken);
}
