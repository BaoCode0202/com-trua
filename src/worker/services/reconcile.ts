import { formatVnDateTime } from '@shared/time';
import {
  buildForeignAccountAlert,
  buildReconciledMessage,
  type ReconciledNotice,
} from '../lib/cron-messages';
import {
  fetchRecentTransactions,
  SepayApiError,
  toIncomingTransaction,
  type IncomingTransaction,
} from '../lib/sepay-api';
import { hasWebhook, type CronContext } from './cron-jobs';
import { postToDiscord } from './discord';
import { isShopAccount } from './payments';

// Đối soát SePay (PLAN mục 12, bắt buộc trước go-live): bù giao dịch webhook bị lỡ (SePay hết lượt
// gửi lại, payload sai dạng, lỗi tạm thời...) và cảnh báo khi tiền mang mã đơn vào tài khoản khác
// tài khoản trong Cài đặt (Baro duyệt phương án B, 28/11/2026). Không lưu gì của tài khoản khác.
// Chặn ghi trùng giữa webhook và đối soát nằm trong database (apply_bank_transaction, 013).

/** Đối soát chạy ở các phút chia hết cho 15 (cron 5 phút một lần). */
const RECONCILE_EVERY_MINUTES = 15;
/** Quét giao dịch 2 giờ gần nhất: lỡ vài lượt (SePay 429, lỗi mạng) vẫn còn lượt sau. */
export const RECONCILE_WINDOW_MS = 2 * 60 * 60 * 1000;
/** Mỗi lượt ghi tối đa chừng này giao dịch (giới hạn subrequest của Worker); còn thì lượt sau. */
export const MAX_RECONCILED_PER_RUN = 10;
const ORDER_CODE = /^CM[A-Z0-9]{6}$/;
const ORDER_CODE_ANYWHERE = /CM[A-Z0-9]{6}/i;
const ORDER_CODE_LENGTH = 8;

export type FetchTransactions = (token: string, sinceVn: string) => Promise<unknown[]>;

export type ReconcileReport =
  | { status: 'skipped'; reason: 'no_token' | 'no_shop_account' | 'rate_limited' }
  | { status: 'done'; reconciled: number; suspects: number; failed: number; alerts: number };

export function isReconcileTick(now: Date): boolean {
  return now.getUTCMinutes() % RECONCILE_EVERY_MINUTES === 0;
}

/** Mã đơn có thể có trong giao dịch: như apply_bank_transaction (mã SePay tách + mọi vị trí trong nội dung). */
export function orderCodeCandidates(payload: IncomingTransaction['payload']): string[] {
  const codes = new Set<string>();
  for (const text of [payload.code, payload.content]) {
    const upper = (text ?? '').toUpperCase();
    for (let i = 0; i + ORDER_CODE_LENGTH <= upper.length; i += 1) {
      const candidate = upper.slice(i, i + ORDER_CODE_LENGTH);
      if (ORDER_CODE.test(candidate)) codes.add(candidate);
    }
  }
  return [...codes];
}

function textField(item: Record<string, unknown>, key: string): string {
  const value = item[key];
  return typeof value === 'string' ? value : '';
}

/**
 * Lọc rẻ trước khi kiểm tra kỹ (giới hạn CPU của Worker): SePay trả giao dịch của MỌI tài khoản
 * trong công ty. Tài khoản quán thì kiểm tra hết; tài khoản khác chỉ cần khi có dạng mã đơn.
 */
function worthParsing(item: unknown, shopAccountNo: string): boolean {
  if (typeof item !== 'object' || item === null) return true; // để toIncomingTransaction đếm là sai dạng
  const row = item as Record<string, unknown>;
  const account = textField(row, 'account_number').trim();
  const subAccount = textField(row, 'sub_account').trim();
  if (account === shopAccountNo || subAccount === shopAccountNo) return true;
  return ORDER_CODE_ANYWHERE.test(
    `${textField(row, 'code')} ${textField(row, 'transaction_content')}`,
  );
}

function splitTransactions(
  items: readonly unknown[],
  shopAccountNo: string,
): { shop: IncomingTransaction[]; foreign: IncomingTransaction[]; invalid: number } {
  const shop: IncomingTransaction[] = [];
  const foreign: IncomingTransaction[] = [];
  let invalid = 0;
  for (const item of items) {
    if (!worthParsing(item, shopAccountNo)) continue;
    const parsed = toIncomingTransaction(item);
    if (parsed.kind === 'invalid') invalid += 1;
    if (parsed.kind !== 'incoming') continue;
    const tx = parsed.transaction;
    (isShopAccount(tx.payload, shopAccountNo) ? shop : foreign).push(tx);
  }
  return { shop, foreign, invalid };
}

interface ShopResult {
  reconciled: number;
  suspects: number;
  failed: number;
  firstError: unknown;
}

/**
 * Ghi các giao dịch của tài khoản quán mà database chưa có (cũ nhất trước). Mỗi giao dịch xử lý
 * riêng: một giao dịch lỗi không chặn các giao dịch sau, và tin Discord vẫn báo những gì đã ghi.
 */
async function reconcileShopTransactions(
  { repo, env }: CronContext,
  shop: readonly IncomingTransaction[],
): Promise<ShopResult> {
  const known = await repo.existingSepayIds(shop.map((tx) => tx.payload.id));
  const missing = shop
    .filter((tx) => !known.has(tx.payload.id))
    .sort((a, b) => a.payload.id - b.payload.id)
    .slice(0, MAX_RECONCILED_PER_RUN);

  const notices: ReconciledNotice[] = [];
  const result: ShopResult = { reconciled: 0, suspects: 0, failed: 0, firstError: null };
  for (const tx of missing) {
    try {
      const outcome = await repo.reconcileTransaction(tx.raw);
      if (outcome.result === 'duplicate') continue;
      if (outcome.result === 'duplicate_suspect') result.suspects += 1;
      else result.reconciled += 1;
      notices.push({
        amount: tx.payload.transferAmount,
        orderCode: outcome.orderCode,
        transferContent: tx.payload.content ?? '',
        result: outcome.result,
      });
    } catch (error) {
      result.failed += 1;
      result.firstError ??= error;
    }
  }
  if (notices.length > 0) {
    // Giao dịch đã ghi (hoặc đã lưu là nghi trùng) thì lượt sau không xử lý lại: tin này chỉ một lần.
    await postToDiscord(env.DISCORD_WEBHOOK_ADMIN, buildReconciledMessage(notices, env.APP_URL));
  }
  return result;
}

/**
 * Tiền mang mã đơn CÓ THẬT vào tài khoản khác tài khoản trong Cài đặt: có lẽ Cài đặt gõ sai số
 * tài khoản (webhook bỏ qua mọi giao dịch thật). Mỗi giao dịch cảnh báo một lần; chưa cấu hình
 * Discord thì chưa nhận, gửi lỗi thì trả lại để lượt sau cảnh báo lại.
 */
async function alertForeignAccounts(
  { repo, env }: CronContext,
  foreign: readonly IncomingTransaction[],
  shopAccountNo: string,
): Promise<number> {
  if (!hasWebhook(env.DISCORD_WEBHOOK_ADMIN)) return 0;
  const withCodes = foreign
    .map((tx) => ({ tx, codes: orderCodeCandidates(tx.payload) }))
    .filter((entry) => entry.codes.length > 0);
  if (withCodes.length === 0) return 0;

  const existing = await repo.existingOrderCodes([...new Set(withCodes.flatMap((e) => e.codes))]);
  const suspicious = withCodes.filter((entry) => entry.codes.some((code) => existing.has(code)));
  if (suspicious.length === 0) return 0;
  const claimed = await repo.claimForeignAccountAlerts(suspicious.map((e) => e.tx.payload.id));
  const fresh = new Set(claimed);
  const toAlert = suspicious.filter((entry) => fresh.has(entry.tx.payload.id));
  if (toAlert.length === 0) return 0;

  console.warn(`Đối soát: ${toAlert.length} giao dịch mang mã đơn vào tài khoản khác Cài đặt.`);
  const sent = await postToDiscord(
    env.DISCORD_WEBHOOK_ADMIN,
    buildForeignAccountAlert({
      count: toAlert.length,
      accountNos: toAlert.map(
        (entry) => entry.tx.payload.subAccount || entry.tx.payload.accountNumber,
      ),
      shopAccountNo,
      appUrl: env.APP_URL,
    }),
  );
  if (sent !== 'sent') {
    await repo.releaseClaims('foreign_alert', claimed);
    return 0;
  }
  return toAlert.length;
}

async function fetchWindow(
  ctx: CronContext,
  token: string,
  fetchTransactions: FetchTransactions,
): Promise<unknown[] | null> {
  try {
    const since = formatVnDateTime(new Date(ctx.now.getTime() - RECONCILE_WINDOW_MS));
    return await fetchTransactions(token, since);
  } catch (error) {
    if (error instanceof SepayApiError && error.failure === 'rate_limited') {
      console.warn('SePay API báo quá giới hạn: bỏ lượt đối soát này.');
      return null;
    }
    throw error;
  }
}

/**
 * Một lượt đối soát. Thiếu token SePay hoặc chưa điền tài khoản nhận tiền thì bỏ qua (ghi cảnh
 * báo). SePay báo quá giới hạn thì bỏ lượt; lỗi khác ném ra để lượt cron đó hiện là thất bại.
 */
export async function reconcileSepay(
  ctx: CronContext,
  fetchTransactions: FetchTransactions = fetchRecentTransactions,
): Promise<ReconcileReport> {
  const token = ctx.env.SEPAY_API_TOKEN?.trim();
  if (!token) {
    console.warn('Chưa có SEPAY_API_TOKEN nên bỏ qua đối soát SePay.');
    return { status: 'skipped', reason: 'no_token' };
  }
  const { shopAccountNo } = await ctx.repo.readSettings();
  if (!shopAccountNo) {
    console.warn('Chưa có số tài khoản nhận tiền trong Cài đặt nên bỏ qua đối soát SePay.');
    return { status: 'skipped', reason: 'no_shop_account' };
  }

  const items = await fetchWindow(ctx, token, fetchTransactions);
  if (!items) return { status: 'skipped', reason: 'rate_limited' };

  const { shop, foreign, invalid } = splitTransactions(items, shopAccountNo);
  const shopResult = await reconcileShopTransactions(ctx, shop);
  const alerts = await alertForeignAccounts(ctx, foreign, shopAccountNo);

  // Chỉ số đếm, không có dữ liệu giao dịch. Chỉ ghi khi có việc đáng chú ý.
  if (invalid + shopResult.reconciled + shopResult.suspects + shopResult.failed > 0) {
    console.warn(
      `Đối soát SePay: ${items.length} giao dịch đọc được, ${shop.length} của quán, ` +
        `bù ${shopResult.reconciled}, nghi trùng ${shopResult.suspects}, lỗi ${shopResult.failed}, ` +
        `sai dạng ${invalid}.`,
    );
  }
  if (shopResult.firstError) throw shopResult.firstError;
  const { reconciled, suspects, failed } = shopResult;
  return { status: 'done', reconciled, suspects, failed, alerts };
}
