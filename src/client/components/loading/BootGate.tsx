import { useState, type ReactNode } from 'react';
import { useElapsed } from '@client/hooks/useElapsed';
import { useSession } from '@client/hooks/useSession';
import { AUTH_CALLBACK_PATH } from '@client/lib/login-intent';
import { LoadingScreen } from './LoadingScreen';
import type { LoadingVariant } from './LoadingScreenView';

/** Màn chờ hiện tối thiểu chừng này để không chớp một cái rồi mất (PLAN mục 15.10). */
const MIN_VISIBLE_MS = 400;

interface BootGateProps {
  /** Phần còn lại của app đã sẵn sàng để vẽ chưa (router đã tải xong trang đầu tiên). */
  isAppReady: boolean;
  children: ReactNode;
}

function initialVariant(): LoadingVariant {
  return window.location.pathname === AUTH_CALLBACK_PATH ? 'auth' : 'boot';
}

/**
 * Lần đầu mở app: giữ màn chờ toàn trang cho tới khi Supabase khôi phục xong phiên đăng nhập,
 * router sẵn sàng và màn chờ đã hiện đủ lâu. Nối tiếp bản tĩnh trong index.html.
 */
export function BootGate({ isAppReady, children }: BootGateProps) {
  const { status } = useSession();
  const hasShownLongEnough = useElapsed(MIN_VISIBLE_MS, 'page-load');
  // Chốt lời hiển thị theo trang lúc mở: không đổi chữ giữa chừng khi callback chuyển trang.
  const [variant] = useState(initialVariant);

  const isBooting = status === 'loading' || !isAppReady || !hasShownLongEnough;
  if (isBooting) return <LoadingScreen variant={variant} timeOrigin="page-load" />;

  return children;
}
