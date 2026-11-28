import type { Json } from '@shared/db.types';
import type { RefundReason, SummaryOrder } from '@shared/shop-summary';
import type { AdminDb } from './supabase';

// Mọi lần đọc/ghi database của cron (PLAN mục 12). Quy tắc nằm trong các hàm database
// (001, 010, 013); ở đây chỉ gọi và đổi dữ liệu sang dạng dùng trong Worker.

export interface ClosedMenu {
  id: number;
  /** "YYYY-MM-DD". */
  menuDate: string;
}

export interface ReminderMenu {
  id: number;
  /** ISO. */
  closesAt: string;
}

export interface NewRefund {
  id: number;
  amount: number;
  reason: RefundReason;
  orderCode: string | null;
  customerName: string | null;
  isSimulated: boolean;
}

export type ReconcileResult =
  | 'matched'
  | 'underpaid'
  | 'late_payment'
  | 'duplicate_payment'
  | 'no_order'
  | 'duplicate'
  | 'duplicate_suspect';

export interface ReconcileOutcome {
  result: ReconcileResult;
  /** Mã đơn database đã khớp; null khi không khớp đơn nào. */
  orderCode: string | null;
}

/** Loại việc cron đã nhận (release_cron_claims, migration 013). */
export type ClaimKind = 'reminder' | 'closing' | 'refund' | 'foreign_alert';

export interface CronSettings {
  /** "12:00:00"; null khi chưa điền giờ giao. */
  deliveryTime: string | null;
  /** Rỗng khi chưa điền tài khoản nhận tiền. */
  shopAccountNo: string;
}

export interface CronRepository {
  expireOverdueOrders(): Promise<number>;
  /** Chốt các menu đã tới giờ, trả về menu vừa chốt (mỗi menu đúng một lần). */
  closeDueMenus(): Promise<ClosedMenu[]>;
  /** Đơn đã trả của một menu, kèm món và cờ giả lập (bảng gửi quán). */
  paidOrdersOfMenu(menuId: number): Promise<SummaryOrder[]>;
  /** Đọc một lần mỗi lượt cron. */
  readSettings(): Promise<CronSettings>;
  claimClosingReminders(): Promise<ReminderMenu[]>;
  /** Mâm hôm nay đã chốt mà chưa báo (mỗi mâm đúng một lần, trừ khi trả lại). */
  claimClosingAnnouncements(): Promise<ClosedMenu[]>;
  claimNewRefunds(limit: number): Promise<NewRefund[]>;
  /** Gửi Discord không được: trả lại việc đã nhận để lượt cron sau gửi lại. */
  releaseClaims(kind: ClaimKind, ids: readonly number[]): Promise<void>;
  /** Id đã ghi vào bank_transactions hoặc đã lưu là nghi trùng: đối soát bỏ qua. */
  existingSepayIds(ids: readonly number[]): Promise<Set<number>>;
  reconcileTransaction(raw: Json): Promise<ReconcileOutcome>;
  existingOrderCodes(codes: readonly string[]): Promise<Set<string>>;
  /** Trả về các id CHƯA từng cảnh báo (và đánh dấu đã cảnh báo). */
  claimForeignAccountAlerts(ids: readonly number[]): Promise<number[]>;
}

function failure(step: string, error: { message: string }): Error {
  return new Error(`Cron: ${step} lỗi: ${error.message}`);
}

export function createCronRepository(db: AdminDb): CronRepository {
  let settings: Promise<CronSettings> | null = null;

  async function loadSettings(): Promise<CronSettings> {
    const { data, error } = await db
      .from('settings')
      .select('delivery_time, bank_account_no')
      .single();
    if (error) throw failure('đọc Cài đặt', error);
    return { deliveryTime: data.delivery_time, shopAccountNo: data.bank_account_no.trim() };
  }

  return {
    async expireOverdueOrders() {
      const { data, error } = await db.rpc('expire_overdue_orders');
      if (error) throw failure('expire_overdue_orders', error);
      return data;
    },

    async closeDueMenus() {
      const { data, error } = await db.rpc('close_due_menus');
      if (error) throw failure('close_due_menus', error);
      return data.map((menu) => ({ id: menu.id, menuDate: menu.menu_date }));
    },

    async paidOrdersOfMenu(menuId) {
      const { data, error } = await db
        .from('orders')
        .select(
          'status, order_items(menu_item_id, dish_name, qty, unit_price), bank_transactions(sepay_id)',
        )
        .eq('menu_id', menuId)
        .eq('status', 'paid');
      if (error) throw failure('đọc đơn đã trả', error);
      return data.map((order) => ({
        status: order.status,
        isSimulated: order.bank_transactions.some((tx) => tx.sepay_id < 0),
        lines: order.order_items.map((line) => ({
          menuItemId: line.menu_item_id,
          dishName: line.dish_name,
          qty: line.qty,
          unitPrice: line.unit_price,
        })),
      }));
    },

    readSettings() {
      settings ??= loadSettings();
      return settings;
    },

    async claimClosingReminders() {
      const { data, error } = await db.rpc('claim_closing_reminders');
      if (error) throw failure('claim_closing_reminders', error);
      return data.map((menu) => ({ id: menu.id, closesAt: menu.closes_at }));
    },

    async claimClosingAnnouncements() {
      const { data, error } = await db.rpc('claim_closing_announcements');
      if (error) throw failure('claim_closing_announcements', error);
      return data.map((menu) => ({ id: menu.id, menuDate: menu.menu_date }));
    },

    async claimNewRefunds(limit) {
      const { data, error } = await db.rpc('claim_new_refunds', { p_limit: limit });
      if (error) throw failure('claim_new_refunds', error);
      return data.map((refund) => ({
        id: refund.id,
        amount: refund.amount,
        reason: refund.reason,
        orderCode: refund.order_code,
        customerName: refund.customer_name,
        isSimulated: refund.is_simulated,
      }));
    },

    async releaseClaims(kind, ids) {
      if (ids.length === 0) return;
      const { error } = await db.rpc('release_cron_claims', { p_kind: kind, p_ids: [...ids] });
      if (error) throw failure('release_cron_claims', error);
    },

    async existingSepayIds(ids) {
      if (ids.length === 0) return new Set();
      const { data, error } = await db.rpc('known_sepay_ids', { p_ids: [...ids] });
      if (error) throw failure('known_sepay_ids', error);
      return new Set(data);
    },

    async reconcileTransaction(raw) {
      const { data, error } = await db.rpc('reconcile_bank_transaction', { p: raw });
      if (error) throw failure('reconcile_bank_transaction', error);
      const row = data[0];
      if (!row) throw new Error('Cron: reconcile_bank_transaction không trả kết quả');
      return { result: row.result as ReconcileResult, orderCode: row.order_code };
    },

    async existingOrderCodes(codes) {
      if (codes.length === 0) return new Set();
      const { data, error } = await db
        .from('orders')
        .select('code')
        .in('code', [...codes]);
      if (error) throw failure('đọc mã đơn', error);
      return new Set(data.map((row) => row.code));
    },

    async claimForeignAccountAlerts(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await db.rpc('claim_foreign_account_alerts', { p_ids: [...ids] });
      if (error) throw failure('claim_foreign_account_alerts', error);
      return data;
    },
  };
}
