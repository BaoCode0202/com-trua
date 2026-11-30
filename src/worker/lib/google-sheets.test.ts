import { importSPKI, jwtVerify } from 'jose';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { generateTestKeyPair, TEST_CLIENT_EMAIL as CLIENT_EMAIL } from '../test/service-account';
import {
  createSheetsClient,
  fetchAccessToken,
  parseServiceAccount,
  type FetchLike,
} from './google-sheets';

let privatePem = '';
let publicPem = '';

beforeAll(async () => {
  ({ privatePem, publicPem } = await generateTestKeyPair());
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('parseServiceAccount', () => {
  test('reads the key file Google gives for a service account', () => {
    const raw = JSON.stringify({
      type: 'service_account',
      client_email: CLIENT_EMAIL,
      private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
    });
    expect(parseServiceAccount(raw)).toEqual({
      clientEmail: CLIENT_EMAIL,
      privateKey: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
    });
  });

  test.each([
    ['text that is not JSON', 'not json'],
    ['a file without the private key', JSON.stringify({ client_email: CLIENT_EMAIL })],
  ])('rejects %s without echoing the secret', (_label, raw) => {
    expect(() => parseServiceAccount(raw)).toThrow(/GOOGLE_SHEETS_SA_KEY/);
  });
});

describe('fetchAccessToken', () => {
  test('exchanges a signed RS256 JWT for an access token', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jsonResponse({ access_token: 'ya29.token' }));
    const now = new Date('2026-11-30T16:00:00Z');

    const token = await fetchAccessToken(
      { clientEmail: CLIENT_EMAIL, privateKey: privatePem },
      fetchImpl,
      now,
    );

    expect(token).toBe('ya29.token');
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('https://oauth2.googleapis.com/token');
    const form = new URLSearchParams(String(init?.body));
    expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    const { payload } = await jwtVerify(
      form.get('assertion') ?? '',
      await importSPKI(publicPem, 'RS256'),
      { currentDate: now },
    );
    expect(payload).toMatchObject({
      iss: CLIENT_EMAIL,
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      exp: Math.floor(now.getTime() / 1000) + 3600,
    });
  });

  test('fails with the HTTP status when Google refuses', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jsonResponse({ error: 'invalid_grant' }, 400));

    await expect(
      fetchAccessToken({ clientEmail: CLIENT_EMAIL, privateKey: privatePem }, fetchImpl),
    ).rejects.toThrow(/HTTP 400/);
  });
});

describe('createSheetsClient', () => {
  test('lists tab titles', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () =>
      jsonResponse({ sheets: [{ properties: { title: 'Đơn' } }, { properties: {} }] }),
    );

    const tabs = await createSheetsClient('sheet-1', 'tok', fetchImpl).listTabs();

    expect(tabs).toEqual(['Đơn']);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/sheet-1?fields=sheets.properties.title',
    );
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer tok' });
  });

  test('appends raw values to a quoted tab range, empty cells for null', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jsonResponse({}));

    await createSheetsClient('sheet-1', 'tok', fetchImpl).appendRows('Hoàn tiền', [
      ['=HYPERLINK("x")', 49000, true, null],
    ]);

    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe(
      `https://sheets.googleapis.com/v4/spreadsheets/sheet-1/values/${encodeURIComponent("'Hoàn tiền'")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      values: [['=HYPERLINK("x")', 49000, true, '']],
    });
  });

  test('skips the call when there is nothing to append', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jsonResponse({}));

    await createSheetsClient('sheet-1', 'tok', fetchImpl).appendRows('Đơn', []);

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test('creates missing tabs with their header row', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => jsonResponse({}));

    await createSheetsClient('sheet-1', 'tok', fetchImpl).addTabs([
      { title: 'Đơn', header: ['Ngày', 'Mã đơn'] },
    ]);

    const [batchUrl, batchInit] = fetchImpl.mock.calls[0] ?? [];
    expect(batchUrl).toBe('https://sheets.googleapis.com/v4/spreadsheets/sheet-1:batchUpdate');
    expect(JSON.parse(String(batchInit?.body))).toEqual({
      requests: [{ addSheet: { properties: { title: 'Đơn' } } }],
    });
    const [, headerInit] = fetchImpl.mock.calls[1] ?? [];
    expect(JSON.parse(String(headerInit?.body))).toEqual({ values: [['Ngày', 'Mã đơn']] });
  });

  test('reports a failed call with its status, never the token', async () => {
    const fetchImpl = vi.fn<FetchLike>(async () => new Response('forbidden', { status: 403 }));

    const error = await createSheetsClient('sheet-1', 'secret-token', fetchImpl)
      .listTabs()
      .catch((caught: unknown) => caught);

    expect(String(error)).toMatch(/HTTP 403/);
    expect(String(error)).not.toMatch(/secret-token/);
  });
});
