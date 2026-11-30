import { importPKCS8, SignJWT } from 'jose';
import { z } from '@shared/zod';

// Ghi vào Google Sheet bằng service account (Phase 12, sao lưu mỗi ngày). Không dùng SDK của Google:
// chỉ cần lấy access token (JWT ký RS256 đổi lấy token) và hai API của Sheets.
// Khoá riêng của service account là secret: không bao giờ ghi ra log, kể cả trong thông báo lỗi.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const JWT_LIFETIME_SECONDS = 3600;
const REQUEST_TIMEOUT_MS = 15_000;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ServiceAccount {
  clientEmail: string;
  privateKey: string;
}

const serviceAccountSchema = z.object({
  client_email: z.string().email(),
  private_key: z.string().includes('PRIVATE KEY'),
});

/** Đọc file JSON khoá của service account (dán nguyên vào `wrangler secret put`). */
export function parseServiceAccount(raw: string): ServiceAccount {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error('GOOGLE_SHEETS_SA_KEY không phải JSON khoá service account.');
  }
  const parsed = serviceAccountSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error('GOOGLE_SHEETS_SA_KEY thiếu client_email hoặc private_key.');
  }
  return { clientEmail: parsed.data.client_email, privateKey: parsed.data.private_key };
}

async function failure(what: string, response: Response): Promise<Error> {
  // Thông báo lỗi của Google không chứa khoá; vẫn cắt ngắn để log gọn.
  const detail = (await response.text().catch(() => '')).slice(0, 300);
  return new Error(`${what}: HTTP ${response.status} ${detail}`);
}

/** Đổi JWT ký bằng khoá service account lấy access token (OAuth 2.0 JWT bearer). */
export async function fetchAccessToken(
  account: ServiceAccount,
  fetchImpl: FetchLike = fetch,
  now: Date = new Date(),
): Promise<string> {
  const key = await importPKCS8(account.privateKey, 'RS256');
  const issuedAt = Math.floor(now.getTime() / 1000);
  const assertion = await new SignJWT({ scope: SHEETS_SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.clientEmail)
    .setAudience(TOKEN_URL)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + JWT_LIFETIME_SECONDS)
    .sign(key);

  const response = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw await failure('Google không cấp access token', response);
  const body = (await response.json()) as { access_token?: unknown };
  if (typeof body.access_token !== 'string') throw new Error('Google trả token không đúng dạng.');
  return body.access_token;
}

export type CellValue = string | number | boolean | null;

export interface SheetsClient {
  /** Tên các tab đang có. */
  listTabs(): Promise<string[]>;
  /** Tạo tab mới, mỗi tab kèm dòng tiêu đề. */
  addTabs(tabs: readonly { title: string; header: readonly string[] }[]): Promise<void>;
  /** Thêm dòng vào cuối tab. Ghi dạng RAW: chữ người dùng gõ (VD "=...") không thành công thức. */
  appendRows(tab: string, rows: readonly (readonly CellValue[])[]): Promise<void>;
}

/** A1 range của cả tab, tên tab đặt trong nháy đơn (tên có dấu, có khoảng trắng). */
function tabRange(tab: string): string {
  return `'${tab.replaceAll("'", "''")}'`;
}

export function createSheetsClient(
  spreadsheetId: string,
  accessToken: string,
  fetchImpl: FetchLike = fetch,
): SheetsClient {
  const base = `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}`;
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

  async function call(what: string, url: string, init: RequestInit = {}): Promise<unknown> {
    const response = await fetchImpl(url, {
      ...init,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw await failure(what, response);
    return response.json();
  }

  async function append(tab: string, rows: readonly (readonly CellValue[])[]): Promise<void> {
    if (rows.length === 0) return;
    const range = encodeURIComponent(tabRange(tab));
    await call(
      `Không ghi được vào tab "${tab}"`,
      `${base}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: 'POST', body: JSON.stringify({ values: rows.map((row) => row.map(toCell)) }) },
    );
  }

  return {
    async listTabs() {
      const body = (await call(
        'Không đọc được Sheet (đã share cho email service account chưa?)',
        `${base}?fields=sheets.properties.title`,
      )) as { sheets?: { properties?: { title?: string } }[] };
      return (body.sheets ?? []).flatMap((sheet) =>
        sheet.properties?.title ? [sheet.properties.title] : [],
      );
    },
    async addTabs(tabs) {
      if (tabs.length === 0) return;
      await call('Không tạo được tab', `${base}:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({
          requests: tabs.map((tab) => ({ addSheet: { properties: { title: tab.title } } })),
        }),
      });
      for (const tab of tabs) await append(tab.title, [tab.header]);
    },
    appendRows: append,
  };
}

/** Ô trống thay cho null (Sheets API không nhận null trong RAW). */
function toCell(value: CellValue): string | number | boolean {
  return value ?? '';
}
