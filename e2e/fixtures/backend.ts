import type { BrowserContext, Route } from '@playwright/test';
import { handleApi } from './api';
import { BASE_URL, NOW, SUPABASE_URL } from './constants';
import { createDb, type FakeDb } from './db';
import { FakeRealtime } from './realtime';
import { handleRest } from './rest';
import {
  AUTH_STORAGE_KEY,
  authUserFor,
  storedSessionFor,
  userIdFromAuthorization,
  type Persona,
} from './session';

// Supabase và Worker giả cho một test: một database trong bộ nhớ dùng chung cho mọi context (VD
// admin publish rồi người đặt thấy menu). Không request nào ra khỏi máy: ngoài app (cùng nguồn),
// Supabase giả, Worker giả và ảnh VietQR giả, mọi thứ khác bị chặn và ghi vào `unexpected`.

export interface RecordedRequest {
  method: string;
  url: string;
  authorization: string | undefined;
  /** Body JSON đã parse (null khi không có). */
  body: unknown;
}

const QR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25" width="250" height="250" shape-rendering="crispEdges"><rect width="25" height="25" fill="#fff"/><path fill="#000" d="M0 0h7v7H0zM18 0h7v7h-7zM0 18h7v7H0zM2 2h3v3H2zM20 2h3v3h-3zM2 20h3v3H2zM9 9h7v7H9z"/></svg>';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'Content-Range',
};

function json(route: Route, status: number, body?: unknown, headers: Record<string, string> = {}) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: { ...CORS_HEADERS, ...headers },
    body: body === undefined ? '' : JSON.stringify(body),
  });
}

function parseBody(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export class FakeBackend {
  readonly db: FakeDb = createDb();
  readonly realtime = new FakeRealtime();
  /** Mọi request tới Supabase và Worker giả (để kiểm tra token gửi kèm). */
  readonly requests: RecordedRequest[] = [];
  /** Request không có trong kịch bản giả: test nên kết thúc với danh sách rỗng. */
  readonly unexpected: string[] = [];
  now: Date = NOW;

  /** Cài giả lập vào một context: giờ cố định, phiên đăng nhập, route, Realtime. */
  async attach(context: BrowserContext, persona: Persona): Promise<void> {
    await context.clock.setFixedTime(this.now);
    if (persona !== 'anon') {
      await context.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [
        AUTH_STORAGE_KEY,
        storedSessionFor(persona),
      ] as const);
    }
    await this.realtime.attach(context);
    await context.route('**/*', (route) => this.handle(route));
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === BASE_URL && !url.pathname.startsWith('/api/')) return route.continue();
    if (url.hostname === 'img.vietqr.io') {
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: QR_SVG });
    }
    const authorization = request.headers()['authorization'];
    const record = {
      method: request.method(),
      url: request.url(),
      authorization,
      body: parseBody(request.postData()),
    };
    if (url.origin === BASE_URL) {
      this.requests.push(record);
      return this.handleApi(route, url, authorization);
    }
    if (url.origin === SUPABASE_URL) {
      this.requests.push(record);
      return this.handleSupabase(route, url, authorization);
    }
    this.unexpected.push(`${request.method()} ${request.url()}`);
    return route.abort();
  }

  private async handleApi(route: Route, url: URL, authorization: string | undefined) {
    const request = route.request();
    const response = handleApi(this.db, {
      method: request.method(),
      path: url.pathname,
      body: parseBody(request.postData()),
      userId: userIdFromAuthorization(authorization),
      now: this.now,
    });
    if (!response) {
      this.unexpected.push(`${request.method()} ${url.pathname}`);
      return json(route, 404, { error: { code: 'NOT_FOUND' } });
    }
    return json(route, response.status, response.body);
  }

  private async handleSupabase(route: Route, url: URL, authorization: string | undefined) {
    const request = route.request();
    const userId = userIdFromAuthorization(authorization);
    if (url.pathname === '/auth/v1/user') {
      const persona = this.personaOf(userId);
      return persona
        ? json(route, 200, authUserFor(persona))
        : json(route, 401, { msg: 'no session' });
    }
    if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
    const table = /^\/rest\/v1\/([a-z_]+)$/.exec(url.pathname)?.[1];
    const response = table
      ? handleRest(this.db, {
          method: request.method(),
          table,
          params: url.searchParams,
          wantsObject: (request.headers()['accept'] ?? '').includes('vnd.pgrst.object'),
          body: parseBody(request.postData()),
        })
      : null;
    if (!response) {
      this.unexpected.push(`${request.method()} ${url.pathname}${url.search}`);
      return route.abort();
    }
    return json(route, response.status, response.body, response.headers);
  }

  private personaOf(userId: string | null): Exclude<Persona, 'anon'> | null {
    const profile = this.db.profiles.find((candidate) => candidate.id === userId);
    if (!profile) return null;
    return profile.role === 'admin' ? 'admin' : 'user';
  }
}
