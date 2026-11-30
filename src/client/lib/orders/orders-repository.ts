import type { OrderStatus } from '@shared/order-api';
import { supabase } from '@client/lib/supabase';
import { toOrderLines, type OrderLine } from './order-line';

// Đọc đơn của chính mình thẳng từ Supabase (RLS: người dùng chỉ thấy đơn của mình; admin thấy
// tất cả nên luôn lọc thêm theo user_id).

export interface PendingOrderRef {
  id: string;
  code: string;
}

/** Dòng món của đơn (có id riêng và thông tin đổi món, Phase 11). */
export type OrderLineView = OrderLine;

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
  menuId: number;
  /** Ngày của menu, "YYYY-MM-DD". */
  menuDate: string;
  /** Giờ chốt của menu, ISO (đổi ý thì hủy trước giờ này). */
  menuClosesAt: string;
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Một đơn của người dùng kèm các món; null nếu không có (sai id, hoặc đơn của người khác). */
export async function fetchOrder(userId: string, orderId: string): Promise<OrderView | null> {
  // Id sai dạng (gõ tay, link hỏng): không có đơn nào như vậy, khỏi hỏi database (sẽ báo lỗi kiểu dữ liệu).
  if (!UUID.test(orderId)) return null;
  const { data, error } = await supabase
    .from('orders')
    // Một chuỗi liền (không nối bằng +) để supabase-js suy ra được kiểu dữ liệu trả về.
    .select(
      'id, code, status, total, service_fee, paid_amount, note, payment_expires_at, menu_id, order_items(id, menu_item_id, dish_name, qty, unit_price, swapped_from, swap_note), daily_menus(menu_date, closes_at)',
    )
    .eq('id', orderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  // Đơn luôn gắn với một menu (khoá ngoại); thiếu là dữ liệu hỏng, không đoán.
  if (!data.daily_menus) throw new Error(`Đơn ${data.code} không có menu đi kèm.`);
  return {
    id: data.id,
    code: data.code,
    status: data.status,
    total: data.total,
    serviceFee: data.service_fee,
    paidAmount: data.paid_amount,
    note: data.note,
    paymentExpiresAt: data.payment_expires_at,
    lines: toOrderLines(data.order_items),
    menuId: data.menu_id,
    menuDate: data.daily_menus.menu_date,
    menuClosesAt: data.daily_menus.closes_at,
  };
}
