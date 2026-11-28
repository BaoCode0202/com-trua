import type { Json } from '@shared/db.types';
import { z } from '@shared/zod';
import { isValidVnDateTime, sepayPayloadSchema, type SepayPayload } from './sepay-payload';

// SePay User API (docs.sepay.vn/api-giao-dich.html) cho cron đối soát (PLAN mục 12): lấy giao dịch
// gần đây để bù những giao dịch webhook bị lỡ. Giới hạn 2 lần gọi/giây theo IP; cron gọi 15 phút
// một lần nên chỉ cần xử lý HTTP 429 bằng cách bỏ lượt.

export const SEPAY_TRANSACTIONS_URL = 'https://my.sepay.vn/userapi/transactions/list';
const REQUEST_TIMEOUT_MS = 10_000;
/** Cột `amount` trong database là int; như webhook (sepay-payload.ts). */
const MAX_AMOUNT = 2_000_000_000;
/** SePay trả tiền dạng chuỗi "18067000.00". */
const MONEY = /^(\d{1,10})(?:\.(\d{1,2}))?$/;
const POSITIVE_ID = /^[1-9]\d{0,15}$/;

export type SepayApiFailure =
  'rate_limited' | 'unauthorized' | 'http_error' | 'network' | 'bad_response';

/** Lỗi gọi SePay API. Thông báo không bao giờ chứa token. */
export class SepayApiError extends Error {
  readonly failure: SepayApiFailure;
  readonly status: number | undefined;

  constructor(failure: SepayApiFailure, status?: number) {
    super(`SePay API: ${failure}${status === undefined ? '' : ` (HTTP ${status})`}`);
    this.name = 'SepayApiError';
    this.failure = failure;
    this.status = status;
  }
}

const listResponseSchema = z.object({ transactions: z.array(z.unknown()) });

const apiTransactionSchema = z.object({
  id: z.union([z.string(), z.number()]),
  bank_brand_name: z.string().max(100).nullish(),
  account_number: z.string().max(50),
  transaction_date: z.string().refine(isValidVnDateTime),
  amount_in: z.union([z.string(), z.number()]),
  amount_out: z.union([z.string(), z.number()]),
  transaction_content: z.string().max(2000).nullish(),
  reference_number: z.string().max(100).nullish(),
  code: z.string().max(50).nullish(),
  sub_account: z.string().max(50).nullish(),
});

/** "18067000.00" (hoặc số) → 18067000. Có phần lẻ khác 0, âm hay quá lớn → null. */
export function parseSepayMoney(value: string | number): number | null {
  const match = MONEY.exec(String(value).trim());
  if (!match) return null;
  if (match[2] && Number(match[2]) !== 0) return null;
  const amount = Number(match[1]);
  return amount <= MAX_AMOUNT ? amount : null;
}

function parseSepayId(value: string | number): number | null {
  const text = String(value).trim();
  if (!POSITIVE_ID.test(text)) return null;
  const id = Number(text);
  return Number.isSafeInteger(id) ? id : null;
}

export interface IncomingTransaction {
  payload: SepayPayload;
  /** Gửi vào reconcile_bank_transaction (lưu ở cột raw): cùng tên trường như webhook. */
  raw: Json;
}

export type ApiTransaction =
  | { kind: 'incoming'; transaction: IncomingTransaction }
  | { kind: 'outgoing' }
  | { kind: 'invalid' };

/**
 * Một giao dịch từ API → dạng payload webhook. Chỉ nhận tiền vào (amount_in > 0, amount_out = 0);
 * dữ liệu lạ (id, số tiền, ngày sai dạng) thì `invalid`, không đoán.
 */
export function toIncomingTransaction(item: unknown): ApiTransaction {
  const parsed = apiTransactionSchema.safeParse(item);
  if (!parsed.success) return { kind: 'invalid' };
  const tx = parsed.data;
  const id = parseSepayId(tx.id);
  const amountIn = parseSepayMoney(tx.amount_in);
  const amountOut = parseSepayMoney(tx.amount_out);
  if (id === null || amountIn === null || amountOut === null) return { kind: 'invalid' };
  if (amountIn <= 0 || amountOut !== 0) return { kind: 'outgoing' };

  const raw = {
    id,
    gateway: tx.bank_brand_name ?? null,
    transactionDate: tx.transaction_date,
    accountNumber: tx.account_number,
    subAccount: tx.sub_account ?? null,
    code: tx.code ?? null,
    content: tx.transaction_content ?? null,
    transferType: 'in',
    transferAmount: amountIn,
    referenceCode: tx.reference_number ?? null,
    source: 'reconcile',
  };
  const payload = sepayPayloadSchema.safeParse(raw);
  if (!payload.success) return { kind: 'invalid' };
  return { kind: 'incoming', transaction: { payload: payload.data, raw } };
}

function failureOf(status: number): SepayApiFailure {
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403) return 'unauthorized';
  return 'http_error';
}

/** Giao dịch (mọi tài khoản trong công ty SePay) từ `sinceVn` ("YYYY-MM-DD HH:mm:ss", giờ VN). */
export async function fetchRecentTransactions(token: string, sinceVn: string): Promise<unknown[]> {
  const url = new URL(SEPAY_TRANSACTIONS_URL);
  url.searchParams.set('transaction_date_min', sinceVn);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new SepayApiError('network');
  }
  if (!response.ok) throw new SepayApiError(failureOf(response.status), response.status);

  const body: unknown = await response.json().catch(() => null);
  const parsed = listResponseSchema.safeParse(body);
  if (!parsed.success) throw new SepayApiError('bad_response', response.status);
  return parsed.data.transactions;
}
