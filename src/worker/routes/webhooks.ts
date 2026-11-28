import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { Json } from '@shared/db.types';
import { runInBackground } from '../lib/background';
import { isSepayTestSend, sepayPayloadSchema } from '../lib/sepay-payload';
import { freshTimestamp, MIN_SECRET_LENGTH, verifySepaySignature } from '../lib/sepay-signature';
import {
  announcePayment,
  applyBankTransaction,
  isShopAccount,
  readShopAccountNo,
} from '../services/payments';
import type { GetAdminDb } from '../services/supabase';
import type { AppEnv } from '../types';

/** Payload SePay chỉ vài trăm byte; lớn hơn thế là bất thường. */
const MAX_BODY_BYTES = 64 * 1024;
const VISIBLE_ACCOUNT_DIGITS = 4;

// SePay chỉ coi là thành công khi nhận 200/201 kèm đúng `{"success": true}`; mọi trạng thái khác
// là lỗi và (khi bật "Tự động gửi lại khi server trả lỗi") sẽ được gửi lại tối đa 7 lần.
function acknowledge(c: Context<AppEnv>) {
  return c.json({ success: true });
}

function reject(c: Context<AppEnv>, status: ContentfulStatusCode) {
  return c.json({ success: false }, status);
}

/**
 * Đọc body nhưng dừng ngay khi vượt `maxBytes` (không nạp cả body lớn vào bộ nhớ: webhook không
 * cần đăng nhập, ai cũng gọi được). Trả null nếu quá lớn.
 */
async function readBodyWithLimit(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get('content-length') ?? Number.NaN);
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return new Uint8Array(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function parseJson(body: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(body));
  } catch {
    return undefined;
  }
}

/** Chỉ để log: 4 số cuối, đủ nhận ra mà không lộ số tài khoản. */
function maskAccount(accountNo: string): string {
  return `…${accountNo.trim().slice(-VISIBLE_ACCOUNT_DIGITS)}`;
}

/**
 * Webhook SePay (PLAN mục 11.2). Không cần đăng nhập, không rate limit; tự xác thực bằng HMAC.
 * Thứ tự: chữ ký và timestamp → dữ liệu → đúng tiền vào, đúng tài khoản quán → ghi vào database.
 * Lỗi database ném ra để handleError trả 500: SePay gửi lại, và database tự chống ghi trùng.
 */
export function createWebhookRoutes(getDb: GetAdminDb) {
  return new Hono<AppEnv>().post('/sepay', async (c) => {
    const secret = c.env.SEPAY_WEBHOOK_SECRET?.trim() ?? '';
    if (secret.length < MIN_SECRET_LENGTH) {
      // Thiếu hoặc quá ngắn thì từ chối (không bỏ qua): SePay gửi lại sau khi đã đặt secret đúng.
      console.error('SEPAY_WEBHOOK_SECRET chưa đặt hoặc quá ngắn: từ chối webhook SePay.');
      return reject(c, 500);
    }

    const body = await readBodyWithLimit(c.req.raw, MAX_BODY_BYTES);
    if (!body) return reject(c, 413);

    const timestamp = freshTimestamp(c.req.header('x-sepay-timestamp'), Date.now());
    if (!timestamp) return reject(c, 401);
    const signature = c.req.header('x-sepay-signature');
    if (!(await verifySepaySignature(secret, timestamp, body, signature))) return reject(c, 401);

    const json = parseJson(body);
    const parsed = sepayPayloadSchema.safeParse(json);
    if (!parsed.success) {
      // Chỉ ghi tên trường sai, không ghi dữ liệu (có số tài khoản, tên người chuyển).
      const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
      console.warn(`Webhook SePay đã ký nhưng sai dạng dữ liệu ở: ${fields || '(cả body)'}`);
      return reject(c, 400);
    }
    const payload = parsed.data;
    if (isSepayTestSend(payload) || payload.transferType !== 'in') return acknowledge(c);

    const db = getDb(c.env);
    const shopAccountNo = await readShopAccountNo(db);
    if (!shopAccountNo) {
      // Chưa điền tài khoản trong Cài đặt: chưa biết tiền này có phải của quán không. Trả lỗi để
      // SePay gửi lại sau khi admin điền xong, thay vì bỏ qua mất giao dịch.
      console.error('Chưa có số tài khoản nhận tiền trong Cài đặt: chưa xử lý webhook SePay.');
      return reject(c, 503);
    }
    if (!isShopAccount(payload, shopAccountNo)) {
      // Tiền vào tài khoản khác cùng công ty SePay. Ghi lại để nếu Cài đặt gõ sai số tài khoản
      // (mọi giao dịch thật đều rơi vào đây) thì còn thấy trong log mà sửa.
      console.warn(
        `Webhook SePay bỏ qua giao dịch ${payload.id}: tài khoản ${maskAccount(payload.accountNumber)}` +
          ` khác tài khoản trong Cài đặt ${maskAccount(shopAccountNo)}.`,
      );
      return acknowledge(c);
    }

    const result = await applyBankTransaction(db, json as Json);
    if (result === 'duplicate_suspect') {
      // Đã lưu riêng (bank_transaction_suspects); trả thành công để SePay thôi gửi lại.
      console.warn(`Webhook SePay: giao dịch ${payload.id} nghi trùng giao dịch đối soát đã ghi.`);
    }
    if (result !== 'duplicate') runInBackground(c, announcePayment(db, c.env, payload, result));
    return acknowledge(c);
  });
}
