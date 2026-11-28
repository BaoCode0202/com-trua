import type { OrderStatus } from '@shared/order-api';
import { supabase } from '@client/lib/supabase';

// Đọc đơn của chính mình thẳng từ Supabase (RLS: người dùng chỉ thấy đơn của mình; admin thấy
// tất cả nên luôn lọc thêm theo user_id).

export interface PendingOrderRef {
  id: string;
  code: string;
}

export interface OrderLineView {
  menuItemId: number;
  dishName: string;
  qty: number;
  unitPrice: number;
}

export interface OrderView {
  id: string;
  code: string;
  status: OrderStatus;
  total: number;
  serviceFee: number;
  paidAmount: number;
  note: string | null;
  /** ISO. */
  paymentExpiresAt: string;
  lines: OrderLineView[];
}

/** Đơn đang chờ thanh toán của người dùng (mỗi người tối đa một đơn), null nếu không có. */
export async function fetchPendingOrder(userId: string): Promise<PendingOrderRef | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('id, code')
    .eq('user_id', userId)
    .eq('status', 'pending_payment')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Một đơn của người dùng kèm các món; null nếu không có (sai id, hoặc đơn của người khác). */
export async function fetchOrder(userId: string, orderId: string): Promise<OrderView | null> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, code, status, total, service_fee, paid_amount, note, payment_expires_at, order_items(menu_item_id, dish_name, qty, unit_price)',
    )
    .eq('id', orderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    code: data.code,
    status: data.status,
    total: data.total,
    serviceFee: data.service_fee,
    paidAmount: data.paid_amount,
    note: data.note,
    paymentExpiresAt: data.payment_expires_at,
    lines: data.order_items.map((line) => ({
      menuItemId: line.menu_item_id,
      dishName: line.dish_name,
      qty: line.qty,
      unitPrice: line.unit_price,
    })),
  };
}
