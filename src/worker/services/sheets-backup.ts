import { addDays, vnDateOf } from '@shared/time';
import {
  createSheetsClient,
  fetchAccessToken,
  parseServiceAccount,
  type CellValue,
  type FetchLike,
  type SheetsClient,
} from '../lib/google-sheets';
import { postToDiscord } from './discord';
import type {
  BackupKind,
  OrderSheetRow,
  RefundSheetRow,
  SheetsRepository,
  TransactionSheetRow,
} from './sheets-repository';

// Sao lưu ra Google Sheet mỗi ngày (Phase 12; Baro chốt 30/11/2026: chỉ sao lưu, DB giữ nguyên).
// Chạy trong giờ 2:00–2:59 sáng giờ Việt Nam, ghi các ngày TỚI HẾT HÔM QUA chưa ghi. Hôm qua lúc đó
// đã trọn: giao dịch 23:xx, khoản hoàn xong lúc khuya, giao dịch đối soát tìm lại muộn (đối soát quét
// lùi 2 giờ) đều đã có. Lượt nào lỗi thì lượt sau trong giờ đó thử lại; lỡ cả đêm thì đêm sau ghi bù.
// Mỗi loại một tab, ghi xong rồi mới đánh dấu: có thể trùng dòng, không bao giờ thiếu.

const VN_UTC_OFFSET_HOURS = 7;
const BACKUP_HOUR_VN = 2;
/**
 * Ghi bù tối đa từng này ngày mỗi lượt: gói Free của Workers cho 50 lần gọi ra ngoài mỗi lượt
 * (mỗi ngày tốn 3 lần đọc database + vài lần gọi Google).
 */
const MAX_DAYS_PER_RUN = 7;
const MB = 1024 * 1024;
/** Gói Free của Supabase: 500 MB. Quá ngưỡng này thì báo admin. */
const DB_LIMIT_MB = 500;
const DB_WARN_MB = 400;

interface TabSpec {
  title: string;
  header: readonly string[];
}

export const SHEET_TABS: Record<BackupKind, TabSpec> = {
  orders: {
    title: 'Đơn',
    header: [
      'Ngày',
      'Mã đơn',
      'Người đặt',
      'Email',
      'Món',
      'Số suất',
      'Đơn giá',
      'Đổi từ',
      'Phí',
      'Tổng đơn',
      'Đã trả',
      'Trạng thái',
      'Giả lập',
      'Lúc đặt',
      'Lúc trả',
      'Ghi chú',
      'Hủy bởi',
      'Lý do hủy',
    ],
  },
  transactions: {
    title: 'Giao dịch',
    header: [
      'Giờ ngân hàng',
      'SePay id',
      'Số tiền',
      'Nội dung',
      'Mã tham chiếu',
      'Mã đơn',
      'Kết quả',
      'Ghi chú admin',
      'Giả lập',
    ],
  },
  refunds: {
    title: 'Hoàn tiền',
    header: [
      'Lúc hoàn',
      'Lúc tạo',
      'Mã đơn',
      'Người nhận',
      'Số tiền',
      'Lý do',
      'Ngân hàng (BIN)',
      'Số tài khoản',
      'Tên tài khoản',
      'Ghi chú',
    ],
  },
  health: {
    title: 'Tình trạng',
    header: ['Ngày', 'Dung lượng DB (MB)', `% của ${DB_LIMIT_MB} MB`],
  },
};

const KINDS: readonly BackupKind[] = ['orders', 'transactions', 'refunds', 'health'];

/** Lượt cron đầu tiên sau 23:00 giờ Việt Nam (cron chạy mỗi 5 phút, theo UTC). */
export function isSheetsBackupTick(now: Date): boolean {
  return (now.getUTCHours() + VN_UTC_OFFSET_HOURS) % 24 === BACKUP_HOUR_VN;
}

/** Các ngày sau `lastDate` tới hết `untilDate` (cả hai "YYYY-MM-DD"), tối đa MAX_DAYS_PER_RUN ngày. */
export function datesToBackUp(lastDate: string, untilDate: string): string[] {
  const dates: string[] = [];
  for (let date = addDays(lastDate, 1); date <= untilDate; date = addDays(date, 1)) {
    if (dates.length === MAX_DAYS_PER_RUN) break;
    dates.push(date);
  }
  return dates;
}

export function orderCells(row: OrderSheetRow): CellValue[] {
  return [
    row.menu_date,
    row.order_code,
    row.customer_name,
    row.customer_email,
    row.dish_name,
    row.qty,
    row.unit_price,
    row.swapped_from,
    row.service_fee,
    row.order_total,
    row.paid_amount,
    row.status,
    row.is_simulated,
    row.created_at,
    row.paid_at,
    row.note,
    row.cancelled_by,
    row.cancel_note,
  ];
}

export function transactionCells(row: TransactionSheetRow): CellValue[] {
  return [
    row.transaction_at,
    row.sepay_id,
    row.amount,
    row.content,
    row.reference_code,
    row.order_code,
    row.match_status,
    row.admin_note,
    row.is_simulated,
  ];
}

export function refundCells(row: RefundSheetRow): CellValue[] {
  return [
    row.done_at,
    row.created_at,
    row.order_code,
    row.customer_name,
    row.amount,
    row.reason,
    row.bank_code,
    row.account_no_last4,
    row.account_name,
    row.note,
  ];
}

export function healthCells(date: string, sizeBytes: number): CellValue[] {
  const sizeMb = Math.round((sizeBytes / MB) * 10) / 10;
  const percent = Math.round((sizeMb / DB_LIMIT_MB) * 1000) / 10;
  return [date, sizeMb, percent];
}

/** Dòng của một loại cho các ngày cần ghi. */
async function rowsFor(
  kind: BackupKind,
  dates: readonly string[],
  repo: SheetsRepository,
): Promise<CellValue[][]> {
  const rows: CellValue[][] = [];
  for (const date of dates) {
    if (kind === 'orders') rows.push(...(await repo.orderRows(date)).map(orderCells));
    if (kind === 'transactions') {
      rows.push(...(await repo.transactionRows(date)).map(transactionCells));
    }
    if (kind === 'refunds') rows.push(...(await repo.refundRows(date)).map(refundCells));
  }
  return rows;
}

async function ensureTabs(client: SheetsClient): Promise<void> {
  const existing = new Set(await client.listTabs());
  await client.addTabs(
    KINDS.map((kind) => SHEET_TABS[kind]).filter((tab) => !existing.has(tab.title)),
  );
}

async function warnIfDatabaseLarge(sizeBytes: number, env: Env): Promise<void> {
  const sizeMb = sizeBytes / MB;
  if (sizeMb < DB_WARN_MB) return;
  const message =
    `Database đã dùng ${Math.round(sizeMb)}/${DB_LIMIT_MB} MB của gói Free Supabase. ` +
    'Xem lại docs/SECURITY.md và PLAN Phase 12 để dọn dữ liệu cũ (đã có bản sao trong Google Sheet).';
  console.warn(message);
  await postToDiscord(env.DISCORD_WEBHOOK_ADMIN, message);
}

export interface SheetsBackupDeps {
  repo: SheetsRepository;
  env: Env;
  now: Date;
  fetchImpl?: FetchLike;
}

export type SheetsBackupResult =
  { status: 'not_configured' } | { status: 'done'; rows: Partial<Record<BackupKind, number>> };

/** Một lượt sao lưu. Ném lỗi khi Google hay database lỗi (cron ghi log bước này thất bại). */
export async function runSheetsBackup({
  repo,
  env,
  now,
  fetchImpl = fetch,
}: SheetsBackupDeps): Promise<SheetsBackupResult> {
  const rawKey = env.GOOGLE_SHEETS_SA_KEY?.trim();
  const spreadsheetId = env.GOOGLE_SHEETS_ID?.trim();
  if (!rawKey || !spreadsheetId) {
    console.warn('Chưa cấu hình GOOGLE_SHEETS_SA_KEY / GOOGLE_SHEETS_ID nên bỏ qua sao lưu.');
    return { status: 'not_configured' };
  }

  const yesterday = addDays(vnDateOf(now), -1);
  const state = await repo.backupState();
  const pending = KINDS.map((kind) => ({
    kind,
    dates: datesToBackUp(state[kind] ?? addDays(yesterday, -1), yesterday),
  })).filter((job) => job.dates.length > 0);
  // Đã ghi xong hôm qua (các lượt sau trong giờ 2:00): không gọi Google.
  if (pending.length === 0) return { status: 'done', rows: {} };

  const token = await fetchAccessToken(parseServiceAccount(rawKey), fetchImpl, now);
  const client = createSheetsClient(spreadsheetId, token, fetchImpl);
  await ensureTabs(client);

  const written: Partial<Record<BackupKind, number>> = {};
  for (const { kind, dates } of pending) {
    const lastOfRun = dates[dates.length - 1] ?? yesterday;
    let rows: CellValue[][];
    if (kind === 'health') {
      const sizeBytes = await repo.databaseSizeBytes();
      await warnIfDatabaseLarge(sizeBytes, env);
      rows = [healthCells(lastOfRun, sizeBytes)];
    } else {
      rows = await rowsFor(kind, dates, repo);
    }
    await client.appendRows(SHEET_TABS[kind].title, rows);
    await repo.markBackedUp(kind, lastOfRun);
    written[kind] = rows.length;
  }
  return { status: 'done', rows: written };
}
