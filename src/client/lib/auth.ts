import { ALLOWED_EMAIL_DOMAIN } from '@shared/constants';
import { supabase } from './supabase';

export const LOGIN_PATH = '/login';

/**
 * Mở trang đăng nhập Google. `hd` chỉ là gợi ý giao diện cho Google;
 * việc chặn email ngoài domain do trigger handle_new_user đảm nhiệm (PLAN mục 9).
 */
export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}${LOGIN_PATH}`,
      queryParams: { hd: ALLOWED_EMAIL_DOMAIN, prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
