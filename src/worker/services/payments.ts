import type { Json } from '@shared/db.types';
import { buildPaymentMessage } from '../lib/discord-messages';
import type { SepayPayload } from '../lib/sepay-payload';
import { postToDiscord } from './discord';
import type { AdminDb } from './supabase';

/** Kết quả hàm apply_bank_transaction (migration 001, 013; PLAN mục 11.2, 12). */
export type BankTransactionResult =
  | 'matched'
  | 'underpaid'
  | 'late_payment'
  | 'duplicate_payment'
  | 'no_order'
  | 'duplicate'
  | 'duplicate_suspect';

/** Số tài khoản nhận tiền trong Cài đặt (rỗng = chưa cấu hình). Chỉ nằm một nơi (PLAN mục 7). */
export async function readShopAccountNo(db: AdminDb): Promise<string> {
  const { data, error } = await db.from('settings').select('bank_account_no').single();
  if (error) throw new Error(`Không đọc được số tài khoản nhận tiền: ${error.message}`);
  return data.bank_account_no.trim();
}

/**
 * Giao dịch có vào đúng tài khoản của quán không. So cả số tài khoản chính và số tài khoản ảo
 * (VA): ngân hàng nhận tiền qua VA thì Cài đặt lưu số VA, SePay gửi số đó ở `subAccount`.
 * Tài khoản khác cùng công ty trên SePay (VD tài khoản cá nhân của Baro) thì bỏ qua.
 */
export function isShopAccount(
  payload: Pick<SepayPayload, 'accountNumber' | 'subAccount'>,
  shopAccountNo: string,
): boolean {
  if (!shopAccountNo) return false;
  return (
    payload.accountNumber.trim() === shopAccountNo || payload.subAccount?.trim() === shopAccountNo
  );
}

/**
 * Ghi giao dịch và khớp vào đơn bằng hàm trong database (chống trùng theo id SePay, xử lý chuyển
 * thiếu, tiền về muộn, chuyển trùng, chuyển thừa). Truyền nguyên payload để lưu bản gốc đối chiếu.
 */
export async function applyBankTransaction(
  db: AdminDb,
  rawPayload: Json,
): Promise<BankTransactionResult> {
  const { data, error } = await db.rpc('apply_bank_transaction', { p: rawPayload });
  if (error) throw new Error(`apply_bank_transaction lỗi: ${error.message}`);
  return data as BankTransactionResult;
}

/**
 * Báo `#com-admin` có tiền vào (PLAN mục 13). Chạy nền sau khi đã trả lời SePay; mọi lỗi chỉ ghi
 * cảnh báo, không làm hỏng việc ghi nhận tiền (CLAUDE.md quy tắc 8). Chưa có webhook thì bỏ qua.
 */
/**
 * Mã đơn database đã khớp cho giao dịch (không phải `code` SePay tự tách, có thể sai hoặc do người
 * chuyển gõ). Đọc không được thì thôi, tin vẫn gửi.
 */
async function readMatchedOrderCode(db: AdminDb, sepayId: number): Promise<string | null> {
  const { data, error } = await db
    .from('bank_transactions')
    .select('orders(code)')
    .eq('sepay_id', sepayId)
    .maybeSingle();
  if (error) return null;
  return data?.orders?.code ?? null;
}

export async function announcePayment(
  db: AdminDb,
  env: Env,
  payload: SepayPayload,
  result: Exclude<BankTransactionResult, 'duplicate'>,
): Promise<void> {
  try {
    if (!env.DISCORD_WEBHOOK_ADMIN) {
      await postToDiscord(undefined, '');
      return;
    }
    const orderCode = result === 'no_order' ? null : await readMatchedOrderCode(db, payload.id);
    const content = buildPaymentMessage({
      amount: payload.transferAmount,
      orderCode,
      transferContent: payload.content ?? '',
      result,
      appUrl: env.APP_URL,
    });
    await postToDiscord(env.DISCORD_WEBHOOK_ADMIN, content);
  } catch (error) {
    console.warn('Không gửi được tin có tiền vào:', error instanceof Error ? error.name : error);
  }
}
