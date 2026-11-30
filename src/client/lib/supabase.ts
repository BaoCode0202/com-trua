import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import type { RealtimeChannel, RealtimeClient } from '@supabase/realtime-js';
import type { Database } from '@shared/db.types';

// Client Supabase phía trình duyệt, dựng từ các gói con thay cho `createClient` của supabase-js
// (Phase 10, giảm bundle trang chủ): supabase-js luôn kéo theo Storage, Functions và Realtime dù
// trang chủ không dùng. Ở đây chỉ có Auth và PostgREST; Realtime tải riêng khi một trang cần nghe
// thay đổi (watchTableChanges). Cách dựng giữ đúng như supabase-js 2.119 (khoá lưu phiên, header,
// token gửi kèm) để phiên đăng nhập cũ vẫn dùng được.
// Chỉ có publishable key: mọi truy vấn đi qua RLS.

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_PUBLISHABLE_KEY (xem .env.example).');
}

const baseUrl = new URL(supabaseUrl.endsWith('/') ? supabaseUrl : `${supabaseUrl}/`);
/** Như supabase-js: đổi khoá này là mọi người bị đăng xuất. */
const AUTH_STORAGE_KEY = `sb-${baseUrl.hostname.split('.')[0]}-auth-token`;

const auth = new AuthClient({
  url: new URL('auth/v1', baseUrl).href,
  headers: { Authorization: `Bearer ${supabaseKey}`, apikey: supabaseKey },
  storageKey: AUTH_STORAGE_KEY,
  autoRefreshToken: true,
  persistSession: true,
  detectSessionInUrl: true,
  flowType: 'pkce',
});

async function sessionToken(): Promise<string | null> {
  const { data } = await auth.getSession();
  return data.session?.access_token ?? null;
}

/** Như fetchWithAuth của supabase-js: gửi kèm token của phiên (chưa đăng nhập thì publishable key). */
const fetchWithAuth: typeof fetch = async (input, init) => {
  const token = await sessionToken();
  const headers = new Headers(init?.headers);
  if (!headers.has('apikey')) headers.set('apikey', supabaseKey);
  if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token ?? supabaseKey}`);
  return fetch(input, { ...init, headers });
};

const rest = new PostgrestClient<Database>(new URL('rest/v1', baseUrl).href, {
  // Như supabase-js: gửi Accept-Profile/Content-Profile: public.
  schema: 'public',
  fetch: fetchWithAuth,
});

/** `supabase.from(...)` (PostgREST) và `supabase.auth` như trước. */
export const supabase = Object.assign(rest, { auth });

let realtimeClient: Promise<RealtimeClient> | null = null;

async function createRealtimeClient(): Promise<RealtimeClient> {
  const { RealtimeClient } = await import('@supabase/realtime-js');
  const url = new URL('realtime/v1', baseUrl);
  url.protocol = url.protocol.replace('http', 'ws');
  const client = new RealtimeClient(url.href, {
    params: { apikey: supabaseKey },
    accessToken: async () => (await sessionToken()) ?? supabaseKey,
  });
  await client.setAuth();
  // Như supabase-js: đổi token (làm mới, đăng nhập, đăng xuất) thì báo cho Realtime.
  auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') void client.setAuth();
    else if (session) void client.setAuth(session.access_token);
  });
  return client;
}

function loadRealtime(): Promise<RealtimeClient> {
  realtimeClient ??= createRealtimeClient().catch((error: unknown) => {
    realtimeClient = null; // lần sau thử tải lại
    throw error;
  });
  return realtimeClient;
}

export interface TableChange {
  table: string;
  /** Bộ lọc của Realtime, VD `id=eq.<uuid>`; bỏ trống là mọi dòng (RLS vẫn áp dụng). */
  filter?: string;
}

/**
 * Nghe thay đổi của các bảng (Realtime, tải riêng ở lần dùng đầu). Mỗi thay đổi gọi `onChange`;
 * `onStatus(true)` khi kênh đã nghe được. Không mở được (trình duyệt chặn WebSocket, mất mạng...)
 * thì chỉ ghi cảnh báo: trang vẫn tự hỏi lại định kỳ. Trả về hàm gỡ kênh.
 */
export function watchTableChanges(
  name: string,
  tables: readonly TableChange[],
  onChange: () => void,
  onStatus?: (isLive: boolean) => void,
): () => void {
  let isActive = true;
  let client: RealtimeClient | null = null;
  let channel: RealtimeChannel | null = null;

  // Thông báo tới sau khi đã gỡ kênh (VD "SUBSCRIBED" đến muộn) thì bỏ qua.
  const handleChange = () => {
    if (isActive) onChange();
  };

  loadRealtime()
    .then((realtime) => {
      if (!isActive) return;
      client = realtime;
      let next = realtime.channel(name);
      for (const { table, filter } of tables) {
        next = next.on(
          'postgres_changes',
          { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) },
          handleChange,
        );
      }
      // Gán trước khi subscribe: subscribe lỗi thì vẫn gỡ được kênh lúc dọn.
      channel = next;
      next.subscribe((status) => {
        if (isActive) onStatus?.(status === 'SUBSCRIBED');
      });
    })
    .catch((error: unknown) => {
      console.warn('Không nghe được Realtime, dùng hỏi lại định kỳ:', error);
    });

  return () => {
    isActive = false;
    if (client && channel) void client.removeChannel(channel);
  };
}
