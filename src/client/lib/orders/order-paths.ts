// Đường dẫn các trang của một đơn (PLAN mục 15).

export const ORDER_PAY_ROUTE = '/orders/:orderId/pay';

export function orderPayPath(orderId: string): string {
  return `/orders/${encodeURIComponent(orderId)}/pay`;
}

export const ORDER_SUCCESS_ROUTE = '/orders/:orderId/success';

export function orderSuccessPath(orderId: string): string {
  return `/orders/${encodeURIComponent(orderId)}/success`;
}

/** Trang "Đơn của tôi" (PLAN mục 15.5). */
export const MY_ORDERS_PATH = '/my-orders';
