import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@shared/db.types';

export type AdminDb = SupabaseClient<Database>;

/** Cách lấy client; middleware nhận tham số này để test thay bằng bản giả. */
export type GetAdminDb = (env: Env) => AdminDb;

// Client dùng secret key (bỏ qua RLS): chỉ chạy trong Worker, không bao giờ gửi về trình duyệt.
export const adminDb: GetAdminDb = (env) => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error('Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY trong cấu hình Worker');
  }
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
};
