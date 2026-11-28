import { supabase } from '@client/lib/supabase';
import type { MyOrder } from './my-orders';

/** Trang "Đơn của tôi" chỉ hiện chừng này đơn gần nhất. */
export const MY_ORDERS_LIMIT = 60;

/**
 * Đơn của mình, mới nhất trước, kèm món, ngày mâm (giờ chốt, giờ cơm tới) và dòng hoàn tiền.
 * RLS chỉ cho thấy đơn và dòng hoàn của chính mình; admin thấy tất cả nên luôn lọc theo user_id.
 */
export async function fetchMyOrders(userId: string): Promise<MyOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    // Một chuỗi liền (không nối bằng +) để supabase-js suy ra được kiểu dữ liệu trả về.
    .select(
      'id, code, status, total, service_fee, paid_amount, note, payment_expires_at, created_at, menu_id, order_items(menu_item_id, dish_name, qty, unit_price), daily_menus(menu_date, closes_at, delivered_at), refunds(amount, status, done_at)',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(MY_ORDERS_LIMIT);
  if (error) throw error;

  return data.flatMap((row) => {
    // Đơn luôn gắn với một menu (khoá ngoại); thiếu là dữ liệu hỏng thì bỏ qua dòng đó.
    if (!row.daily_menus) return [];
    return [
      {
        id: row.id,
        code: row.code,
        status: row.status,
        total: row.total,
        serviceFee: row.service_fee,
        paidAmount: row.paid_amount,
        note: row.note,
        paymentExpiresAt: row.payment_expires_at,
        createdAt: row.created_at,
        menuId: row.menu_id,
        menuDate: row.daily_menus.menu_date,
        menuClosesAt: row.daily_menus.closes_at,
        deliveredAt: row.daily_menus.delivered_at,
        lines: row.order_items.map((line) => ({
          menuItemId: line.menu_item_id,
          dishName: line.dish_name,
          qty: line.qty,
          unitPrice: line.unit_price,
        })),
        refunds: row.refunds.map((refund) => ({
          amount: refund.amount,
          status: refund.status,
          doneAt: refund.done_at,
        })),
      },
    ];
  });
}
