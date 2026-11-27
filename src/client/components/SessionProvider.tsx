import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { SessionContext, type SessionState } from '@client/hooks/useSession';
import { supabase } from '@client/lib/supabase';

interface SessionProviderProps {
  children: ReactNode;
}

const INITIAL_STATE: SessionState = { status: 'loading', session: null };

// Theo dõi phiên đăng nhập của Supabase và chia sẻ cho cả app.
export function SessionProvider({ children }: SessionProviderProps) {
  const [state, setState] = useState<SessionState>(INITIAL_STATE);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Supabase bắn INITIAL_SESSION ngay sau khi khởi tạo xong (kể cả đổi `?code=` lấy phiên).
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setState({ status: session ? 'signed-in' : 'signed-out', session });
      // Đăng xuất thì xoá cache để người sau không thấy dữ liệu của người trước.
      if (event === 'SIGNED_OUT') queryClient.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <SessionContext value={state}>{children}</SessionContext>;
}
