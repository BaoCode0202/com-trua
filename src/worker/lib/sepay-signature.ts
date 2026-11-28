// Xác thực webhook SePay bằng HMAC-SHA256 (PLAN mục 11.2, developer.sepay.vn › Webhooks › Xác thực):
// SePay ký chuỗi `{timestamp}.{raw_body}` bằng Secret Key, gửi `X-SePay-Signature: sha256=<hex>`
// và `X-SePay-Timestamp` (giây).

/**
 * Lệch giờ tối đa chấp nhận. Tài liệu SePay chỉ ví dụ 5 phút; chưa rõ khi gửi lại SePay có ký
 * lại với timestamp mới không, mà SePay gửi lại tới ~33 phút sau lần đầu. Database đã chống ghi
 * trùng theo id giao dịch nên gửi lại một yêu cầu cũ đã ký không gây hại gì; để 1 giờ cho chắc
 * không từ chối nhầm lần gửi lại của chính SePay.
 */
export const MAX_CLOCK_SKEW_SECONDS = 60 * 60;

/** Secret quá ngắn thì đoán được bằng cách gửi thử nhiều lần: coi như chưa cấu hình. */
export const MIN_SECRET_LENGTH = 16;

const SIGNATURE_PREFIX = 'sha256=';
const SIGNATURE_PATTERN = /^sha256=([0-9a-f]{64})$/;
const TIMESTAMP_PATTERN = /^\d{1,12}$/;
const MS_PER_SECOND = 1000;

/** Timestamp (giây) hợp lệ và còn mới; null nếu thiếu, sai dạng hoặc lệch quá xa. */
export function freshTimestamp(header: string | undefined, nowMs: number): string | null {
  if (!header || !TIMESTAMP_PATTERN.test(header)) return null;
  const skew = Math.abs(nowMs / MS_PER_SECOND - Number(header));
  return skew <= MAX_CLOCK_SKEW_SECONDS ? header : null;
}

function signedMessage(timestamp: string, body: Uint8Array): Uint8Array {
  const prefix = new TextEncoder().encode(`${timestamp}.`);
  const message = new Uint8Array(prefix.byteLength + body.byteLength);
  message.set(prefix, 0);
  message.set(body, prefix.byteLength);
  return message;
}

function hmacKey(secret: string, usage: 'sign' | 'verify'): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  );
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/** Chữ ký `sha256=<hex>` của `{timestamp}.{body}`, tính trên đúng các byte của body. */
export async function signSepayPayload(
  secret: string,
  timestamp: string,
  body: Uint8Array,
): Promise<string> {
  const key = await hmacKey(secret, 'sign');
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, signedMessage(timestamp, body)));
  return `${SIGNATURE_PREFIX}${toHex(mac)}`;
}

/**
 * Chữ ký trong header có đúng là SePay ký `{timestamp}.{body}` bằng `secret` không. So sánh bằng
 * `crypto.subtle.verify` (thời gian không phụ thuộc chữ ký sai ở đâu).
 */
export async function verifySepaySignature(
  secret: string,
  timestamp: string,
  body: Uint8Array,
  signatureHeader: string | undefined,
): Promise<boolean> {
  const match = SIGNATURE_PATTERN.exec(signatureHeader?.trim().toLowerCase() ?? '');
  if (!match) return false;
  const key = await hmacKey(secret, 'verify');
  return crypto.subtle.verify('HMAC', key, fromHex(match[1]), signedMessage(timestamp, body));
}
