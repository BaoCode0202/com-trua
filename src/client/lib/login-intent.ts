import { isAuthErrorKind, type AuthErrorKind } from './auth-error';

// Ý định đăng nhập (PLAN mục 9): người dùng muốn quay về đâu, có tự đặt đơn tiếp không.
// - Trên URL (`?login=1&returnTo=…`): điều khiển việc mở modal đăng nhập.
// - Trong sessionStorage: giữ ý định khi trình duyệt rời sang Google rồi quay lại /auth/callback.
//
// Cờ `resumeCheckout` KHÔNG bao giờ đọc từ URL: một đường link dựng sẵn không được phép khiến
// người bấm tự đặt đơn. Nó chỉ đi qua history state do chính app đặt khi bấm "Đặt cơm thôi!".
// Phase 5, trước khi tự đặt đơn, còn phải kiểm tra: giỏ không rỗng, menu vẫn đang mở,
// đúng menu lúc bấm, dùng một idempotency key, và xoá cờ trước khi gửi để tải lại trang không đặt lần nữa.

export const HOME_PATH = '/';
export const AUTH_CALLBACK_PATH = '/auth/callback';

export interface LoginIntent {
  returnTo: string;
  /** Đăng nhập xong thì tự gửi đặt đơn với giỏ hiện tại (dùng từ Phase 5). */
  resumeCheckout: boolean;
}

export interface LoginRequest {
  returnTo: string;
  error: AuthErrorKind | null;
}

export type IntentStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const STORAGE_KEY = 'com-trua:login-intent';
const INTENT_TTL_MS = 10 * 60 * 1000;
const PLACEHOLDER_ORIGIN = 'http://app.invalid';
const PARAM = { open: 'login', returnTo: 'returnTo', error: 'loginError' } as const;
const FLAG_ON = '1';
const DEFAULT_INTENT: LoginIntent = { returnTo: HOME_PATH, resumeCheckout: false };

// Đường dẫn trong app: một dấu `/` rồi tới ký tự KHÔNG phải `/` hay `\`
// (`//host` và `/\host` bị trình duyệt hiểu là một máy chủ khác).
const IN_APP_PATH = /^\/(?![\\/])/;
const CALLBACK_PATH_PATTERN = /^\/auth\/callback(\/|$)/i;

function isCallbackPath(pathname: string): boolean {
  try {
    // React Router giải mã % và gộp các dấu `/` liền nhau trước khi so route, nên ở đây cũng vậy.
    const normalised = decodeURIComponent(pathname).replace(/[\\/]+/g, '/');
    return CALLBACK_PATH_PATTERN.test(normalised);
  } catch {
    // Mã hoá % hỏng: không đoán, coi như không an toàn.
    return true;
  }
}

/** Chỉ nhận đường dẫn trong app; mọi thứ trỏ ra ngoài (hoặc về trang callback) đều thành trang chủ. */
export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== 'string' || !IN_APP_PATH.test(value)) return HOME_PATH;

  let url: URL;
  try {
    url = new URL(value, PLACEHOLDER_ORIGIN);
  } catch {
    return HOME_PATH;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN || isCallbackPath(url.pathname)) return HOME_PATH;

  // URL đã gộp các đoạn `..`; kết quả có thể thành `//host`, nên kiểm tra lại lần nữa.
  const path = `${url.pathname}${url.search}${url.hash}`;
  return IN_APP_PATH.test(path) ? path : HOME_PATH;
}

/**
 * Chuỗi query để mở modal đăng nhập. `currentSearch` là query của trang đang đứng:
 * các tham số riêng của trang được giữ lại, tham số đăng nhập cũ (nếu có) bị thay.
 */
export function buildLoginSearch(request: Partial<LoginRequest> = {}, currentSearch = ''): string {
  const params = new URLSearchParams(stripLoginParams(currentSearch));
  params.set(PARAM.open, FLAG_ON);
  const returnTo = sanitizeReturnTo(request.returnTo);
  if (returnTo !== HOME_PATH) params.set(PARAM.returnTo, returnTo);
  if (request.error) params.set(PARAM.error, request.error);
  return `?${params.toString()}`;
}

/** Trả về null khi URL không yêu cầu mở modal đăng nhập. */
export function readLoginRequest(search: string): LoginRequest | null {
  const params = new URLSearchParams(search);
  if (params.get(PARAM.open) !== FLAG_ON) return null;

  const error = params.get(PARAM.error);
  return {
    returnTo: sanitizeReturnTo(params.get(PARAM.returnTo)),
    error: isAuthErrorKind(error) ? error : null,
  };
}

export function stripLoginParams(search: string): string {
  const params = new URLSearchParams(search);
  for (const name of Object.values(PARAM)) params.delete(name);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

/** Các cờ app gắn vào history state của React Router khi tự mở modal (không đi qua URL). */
export interface LoginNavigationState {
  /** Đăng nhập xong thì tự đặt đơn tiếp. */
  resumeCheckout?: boolean;
  /** Modal do app mở bằng một bước push: đóng lại thì lùi một bước lịch sử. */
  openedInApp?: boolean;
}

function readStateFlag(navigationState: unknown, flag: keyof LoginNavigationState): boolean {
  if (typeof navigationState !== 'object' || navigationState === null) return false;
  return (navigationState as Record<string, unknown>)[flag] === true;
}

export function readResumeCheckout(navigationState: unknown): boolean {
  return readStateFlag(navigationState, 'resumeCheckout');
}

export function wasOpenedInApp(navigationState: unknown): boolean {
  return readStateFlag(navigationState, 'openedInApp');
}

function sessionStore(): IntentStorage | null {
  try {
    return window.sessionStorage;
  } catch {
    // Trình duyệt chặn storage (chế độ riêng tư...): coi như không lưu được.
    return null;
  }
}

function isFresh(savedAt: unknown, now: number): boolean {
  return typeof savedAt === 'number' && savedAt <= now && now - savedAt <= INTENT_TTL_MS;
}

function parseIntent(raw: string | null, now: number): LoginIntent {
  if (!raw) return DEFAULT_INTENT;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_INTENT;
    const candidate = parsed as Record<string, unknown>;
    if (!isFresh(candidate.savedAt, now)) return DEFAULT_INTENT;
    return {
      returnTo: sanitizeReturnTo(candidate.returnTo),
      resumeCheckout: candidate.resumeCheckout === true,
    };
  } catch {
    return DEFAULT_INTENT;
  }
}

export function saveLoginIntent(
  intent: LoginIntent,
  storage: IntentStorage | null = sessionStore(),
  now: number = Date.now(),
): void {
  const stored = {
    returnTo: sanitizeReturnTo(intent.returnTo),
    resumeCheckout: intent.resumeCheckout,
    savedAt: now,
  };
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch (error) {
    // Không lưu được thì đăng nhập xong về trang chủ; không chặn việc đăng nhập.
    console.warn('Không lưu được ý định đăng nhập:', error);
  }
}

/** Ý định quá 10 phút, hỏng hoặc không có thì trả về mặc định (về trang chủ, không đặt đơn tiếp). */
export function readLoginIntent(
  storage: IntentStorage | null = sessionStore(),
  now: number = Date.now(),
): LoginIntent {
  try {
    return parseIntent(storage?.getItem(STORAGE_KEY) ?? null, now);
  } catch {
    return DEFAULT_INTENT;
  }
}

export function clearLoginIntent(storage: IntentStorage | null = sessionStore()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Không xoá được cũng không sao: lần đọc sau vẫn được kiểm tra lại và có hạn 10 phút.
  }
}
