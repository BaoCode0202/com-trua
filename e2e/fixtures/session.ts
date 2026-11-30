import { AUTH_STORAGE_KEY, NOW, SUPABASE_PUBLISHABLE_KEY } from './constants';
import { ADMIN_ID, USER_ID } from './db';

// Phiên đăng nhập giả, gieo vào localStorage đúng khoá mà auth-js đọc. JWT không ký thật: Supabase
// và Worker đều là bản giả, chỉ cần `sub` để biết ai đang gọi.

export type Persona = 'anon' | 'user' | 'admin';

interface PersonaInfo {
  id: string;
  email: string;
  fullName: string;
}

const PERSONAS: Readonly<Record<Exclude<Persona, 'anon'>, PersonaInfo>> = {
  user: { id: USER_ID, email: 'trung@ticketbox.vn', fullName: 'Trung Nguyễn' },
  admin: { id: ADMIN_ID, email: 'bao@ticketbox.vn', fullName: 'Bảo Phạm' },
};

const SESSION_SECONDS = 24 * 3600;

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function accessTokenFor(persona: Exclude<Persona, 'anon'>): string {
  const { id, email } = PERSONAS[persona];
  const exp = Math.floor(NOW.getTime() / 1000) + SESSION_SECONDS;
  const header = base64Url({ alg: 'HS256', typ: 'JWT' });
  const payload = base64Url({ sub: id, email, role: 'authenticated', aud: 'authenticated', exp });
  return `${header}.${payload}.e2e-signature`;
}

export function authUserFor(persona: Exclude<Persona, 'anon'>) {
  const { id, email, fullName } = PERSONAS[persona];
  return {
    id,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    app_metadata: { provider: 'google' },
    user_metadata: { full_name: fullName },
    created_at: '2026-11-01T00:00:00Z',
  };
}

/** Giá trị auth-js lưu ở localStorage[AUTH_STORAGE_KEY]. */
export function storedSessionFor(persona: Exclude<Persona, 'anon'>): string {
  const expiresAt = Math.floor(NOW.getTime() / 1000) + SESSION_SECONDS;
  return JSON.stringify({
    access_token: accessTokenFor(persona),
    token_type: 'bearer',
    expires_in: SESSION_SECONDS,
    expires_at: expiresAt,
    refresh_token: `e2e-refresh-${persona}`,
    user: authUserFor(persona),
  });
}

/** Ai đang gọi, đọc từ header Authorization ("Bearer <jwt>"); key công khai nghĩa là chưa đăng nhập. */
export function userIdFromAuthorization(header: string | undefined): string | null {
  const token = header?.replace(/^Bearer\s+/i, '');
  if (!token || token === SUPABASE_PUBLISHABLE_KEY) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export { AUTH_STORAGE_KEY };
