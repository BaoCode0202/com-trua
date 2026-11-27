import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
import type { SessionStatus } from '@client/routes/access';

export interface SessionState {
  status: SessionStatus;
  session: Session | null;
}

export const SessionContext = createContext<SessionState | null>(null);

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession phải được dùng bên trong <SessionProvider>.');
  }
  return value;
}
