// Hằng số dùng chung của bộ E2E (Phase 10, Baro chọn cách A: Supabase và Worker đều giả, chạy tất
// định, không cần Docker).

/**
 * Địa chỉ Supabase nhúng vào bản build E2E. Phải trùng project thật vì CSP trong public/_headers
 * chỉ cho kết nối tới đó; mọi request tới địa chỉ này đều bị Playwright chặn và trả lời giả.
 */
export const SUPABASE_URL = 'https://bnajybylifvpmymburqg.supabase.co';
/** Key giả: không request nào tới được Supabase thật. */
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_e2e_not_a_real_key';
/** Như supabase-js: `sb-<project ref>-auth-token`. */
export const AUTH_STORAGE_KEY = 'sb-bnajybylifvpmymburqg-auth-token';

/** Cổng của bản build chạy thử (không đụng cổng 5173 của dev server). */
export const E2E_PORT = 4473;
export const BASE_URL = `http://localhost:${E2E_PORT}`;

/** Thứ Hai 30/11/2026, 08:36 giờ VN: mâm hôm nay đang mở, chốt 10:00. */
export const NOW = new Date('2026-11-30T01:36:00Z');
export const TODAY = '2026-11-30';

/** "2026-11-30" + "10:00" giờ VN → ISO. */
export function vnAt(date: string, clock: string): string {
  return new Date(`${date}T${clock}:00+07:00`).toISOString();
}

export function minutesAfter(instant: Date, minutes: number): string {
  return new Date(instant.getTime() + minutes * 60 * 1000).toISOString();
}
