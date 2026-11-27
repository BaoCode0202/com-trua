import { createClient } from '@supabase/supabase-js';
import type { Database } from '@shared/db.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error('Thiếu VITE_SUPABASE_URL hoặc VITE_SUPABASE_PUBLISHABLE_KEY (xem .env.example).');
}

// Client phía trình duyệt: chỉ có publishable key, mọi truy vấn đi qua RLS.
export const supabase = createClient<Database>(supabaseUrl, supabasePublishableKey, {
  auth: { flowType: 'pkce' },
});
