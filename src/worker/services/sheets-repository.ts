import type { Database } from '@shared/db.types';
import type { AdminDb } from './supabase';

// Đọc dữ liệu cho bản sao lưu Google Sheet (migration 017). Các hàm database đã lọc theo ngày giờ
// Việt Nam và che số tài khoản; ở đây chỉ gọi.

type Fn = Database['public']['Functions'];
/** Type sinh tự động coi cột trả về của hàm là không null; thực tế ghi chú, giờ trả... có thể null. */
type Nullable<T> = { [K in keyof T]: T[K] | null };
export type OrderSheetRow = Nullable<Fn['sheet_order_rows']['Returns'][number]>;
export type TransactionSheetRow = Nullable<Fn['sheet_transaction_rows']['Returns'][number]>;
export type RefundSheetRow = Nullable<Fn['sheet_refund_rows']['Returns'][number]>;

export type BackupKind = 'orders' | 'transactions' | 'refunds' | 'health';

export interface SheetsRepository {
  /** Ngày cuối cùng ("YYYY-MM-DD") đã ghi sang Sheet của từng loại. */
  backupState(): Promise<Partial<Record<BackupKind, string>>>;
  orderRows(date: string): Promise<OrderSheetRow[]>;
  transactionRows(date: string): Promise<TransactionSheetRow[]>;
  refundRows(date: string): Promise<RefundSheetRow[]>;
  databaseSizeBytes(): Promise<number>;
  markBackedUp(kind: BackupKind, date: string): Promise<void>;
}

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

export function createSheetsRepository(db: AdminDb): SheetsRepository {
  return {
    async backupState() {
      const { data, error } = await db.from('sheet_backups').select('kind, last_date');
      if (error) fail('Không đọc được sheet_backups', error);
      return Object.fromEntries(data.map((row) => [row.kind, row.last_date]));
    },
    async orderRows(date) {
      const { data, error } = await db.rpc('sheet_order_rows', { p_date: date });
      if (error) fail('Gọi sheet_order_rows không được', error);
      return data;
    },
    async transactionRows(date) {
      const { data, error } = await db.rpc('sheet_transaction_rows', { p_date: date });
      if (error) fail('Gọi sheet_transaction_rows không được', error);
      return data;
    },
    async refundRows(date) {
      const { data, error } = await db.rpc('sheet_refund_rows', { p_date: date });
      if (error) fail('Gọi sheet_refund_rows không được', error);
      return data;
    },
    async databaseSizeBytes() {
      const { data, error } = await db.rpc('database_size_bytes');
      if (error) fail('Gọi database_size_bytes không được', error);
      return Number(data);
    },
    async markBackedUp(kind, date) {
      const { error } = await db.rpc('mark_sheet_backup', { p_kind: kind, p_date: date });
      if (error) fail('Gọi mark_sheet_backup không được', error);
    },
  };
}
