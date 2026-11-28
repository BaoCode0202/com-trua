import { supabase } from '@client/lib/supabase';
import {
  accountFromColumns,
  hasSimulatedPayment,
  isSimulatedSepayId,
  type BoardOrder,
  type OrderLookup,
  type OrdersBoard,
  type PendingRefund,
  type UnmatchedTransaction,
} from './orders-board';

// Đọc dữ liệu trang admin vận hành `/admin/orders` thẳng qua Supabase: RLS cho admin đọc mọi đơn,
// dòng hoàn, giao dịch và hồ sơ (migration 001). Mọi lệnh GHI đi qua Worker
// (hooks/admin/useAdminOrders.ts). Lỗi Supabase ném nguyên để describeError đổi ra câu tiếng Việt.

/** Hai tab việc tồn hiện tối đa chừng này dòng (cũ nhất trước); bình thường chỉ vài dòng. */
export const BACKLOG_LIST_LIMIT = 200;

/** Đơn còn hiện trên bảng: đã trả, hoặc còn chờ thanh toán (lọc quá hạn ở deliveryOrders). */
const BOARD_ORDER_STATUSES = ['paid', 'pending_payment'] as const;

async function fetchBoardOrders(menuId: number): Promise<BoardOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    // Một chuỗi liền (không nối bằng +) để supabase-js suy ra được kiểu dữ liệu trả về.
    .select(
      'id, code, status, total, paid_amount, note, created_at, payment_expires_at, order_items(menu_item_id, dish_name, qty, unit_price), profiles(full_name), bank_transactions(sepay_id)',
    )
    .eq('menu_id', menuId)
    .in('status', BOARD_ORDER_STATUSES)
    .order('created_at');
  if (error) throw error;

  return data.map((row) => ({
    id: row.id,
    code: row.code,
    status: row.status,
    total: row.total,
    paidAmount: row.paid_amount,
    note: row.note,
    createdAt: row.created_at,
    paymentExpiresAt: row.payment_expires_at,
    // Hồ sơ luôn có (khoá ngoại, full_name NOT NULL); phòng dữ liệu lạ thì hiện mã đơn.
    customerName: row.profiles?.full_name ?? row.code,
    lines: row.order_items.map((line) => ({
      menuItemId: line.menu_item_id,
      dishName: line.dish_name,
      qty: line.qty,
      unitPrice: line.unit_price,
    })),
    isSimulated: hasSimulatedPayment(row.bank_transactions.map((tx) => tx.sepay_id)),
  }));
}

/** Menu của một ngày ("YYYY-MM-DD", giờ VN) và các đơn còn hiệu lực của menu đó. */
export async function fetchOrdersBoard(menuDate: string): Promise<OrdersBoard> {
  const { data, error } = await supabase
    .from('daily_menus')
    .select('id, menu_date, status, closes_at, delivered_at')
    .eq('menu_date', menuDate)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { menu: null, orders: [] };

  return {
    menu: {
      id: data.id,
      menuDate: data.menu_date,
      status: data.status,
      closesAt: data.closes_at,
      deliveredAt: data.delivered_at,
    },
    orders: await fetchBoardOrders(data.id),
  };
}

/** Mọi dòng hoàn chưa chuyển (mọi ngày), cũ nhất trước. */
export async function fetchPendingRefunds(): Promise<PendingRefund[]> {
  const { data, error } = await supabase
    .from('refunds')
    .select(
      'id, amount, reason, note, created_at, bank_transaction_id, to_bank_code, to_account_no, to_account_name, orders(code, bank_transactions(sepay_id)), profiles(full_name, refund_bank_code, refund_account_no, refund_account_name)',
    )
    .eq('status', 'pending')
    .order('created_at')
    .limit(BACKLOG_LIST_LIMIT);
  if (error) throw error;

  return data.map((row) => {
    const orderPayments = row.orders?.bank_transactions.map((tx) => tx.sepay_id) ?? [];
    return {
      id: row.id,
      amount: row.amount,
      reason: row.reason,
      note: row.note,
      createdAt: row.created_at,
      orderCode: row.orders?.code ?? null,
      sepayId: row.bank_transaction_id,
      customerName: row.profiles?.full_name ?? null,
      snapshotAccount: accountFromColumns(row.to_bank_code, row.to_account_no, row.to_account_name),
      profileAccount: row.profiles
        ? accountFromColumns(
            row.profiles.refund_bank_code,
            row.profiles.refund_account_no,
            row.profiles.refund_account_name,
          )
        : null,
      isSimulated:
        isSimulatedSepayId(row.bank_transaction_id) || hasSimulatedPayment(orderPayments),
    };
  });
}

/** Giao dịch tiền vào không khớp đơn nào (`match_status = 'no_order'`, mọi ngày), cũ nhất trước. */
export async function fetchUnmatchedTransactions(): Promise<UnmatchedTransaction[]> {
  const { data, error } = await supabase
    .from('bank_transactions')
    .select('sepay_id, amount, content, code, transaction_date, reference_code')
    .eq('match_status', 'no_order')
    .order('created_at')
    .limit(BACKLOG_LIST_LIMIT);
  if (error) throw error;

  return data.map((row) => ({
    sepayId: row.sepay_id,
    amount: row.amount,
    content: row.content,
    code: row.code,
    transactionDate: row.transaction_date,
    referenceCode: row.reference_code,
  }));
}

/**
 * Đơn theo mã (đã viết hoa, VD "CMA7K2Q9"), mọi ngày, để admin xem lại trước khi gán giao dịch
 * vào; null khi không có đơn nào mang mã đó.
 */
export async function fetchOrderByCode(code: string): Promise<OrderLookup | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('code, status, total, paid_amount, profiles(full_name), daily_menus(menu_date)')
    .eq('code', code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    code: data.code,
    status: data.status,
    total: data.total,
    paidAmount: data.paid_amount,
    customerName: data.profiles?.full_name ?? data.code,
    menuDate: data.daily_menus?.menu_date ?? '',
  };
}

/** Số việc còn tồn cho huy hiệu cạnh mục "Đơn hàng": dòng hoàn chưa chuyển và giao dịch chưa khớp. */
export async function fetchBacklogCounts(): Promise<{ refunds: number; transactions: number }> {
  const [refunds, transactions] = await Promise.all([
    supabase.from('refunds').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase
      .from('bank_transactions')
      .select('sepay_id', { count: 'exact', head: true })
      .eq('match_status', 'no_order'),
  ]);
  if (refunds.error) throw refunds.error;
  if (transactions.error) throw transactions.error;
  return { refunds: refunds.count ?? 0, transactions: transactions.count ?? 0 };
}
