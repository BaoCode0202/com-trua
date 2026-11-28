import { useState, type ReactNode } from 'react';
import { useElapsed } from '@client/hooks/useElapsed';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { AUTH_CALLBACK_PATH } from '@client/lib/login-intent';
import { isIdentitySettled, roleStatusFrom } from '@client/routes/access';
import { LoadingScreen } from './LoadingScreen';
import type { LoadingVariant } from './LoadingScreenView';

/** Màn chờ hiện tối thiểu chừng này để không chớp một cái rồi mất (PLAN mục 15.10). */
const MIN_VISIBLE_MS = 400;

/**
 * Hồ sơ chỉ để hiện tên và nút admin. Quá chừng này (tính từ lúc tải trang) mà chưa đọc xong thì
 * vào app luôn, chỗ hiện tên dùng tạm tên Google trong phiên.
 */
const PROFILE_WAIT_MAX_MS = 3000;

interface BootGateProps {
  /** Phần còn lại của app đã sẵn sàng để vẽ chưa (router đã tải xong trang đầu tiên). */
  isAppReady: boolean;
  children: ReactNode;
}

function initialVariant(): LoadingVariant {
  return window.location.pathname === AUTH_CALLBACK_PATH ? 'auth' : 'boot';
}

/**
 * Lần đầu mở app: giữ màn chờ toàn trang cho tới khi biết ai đang dùng (phiên đăng nhập và hồ sơ),
 * router sẵn sàng và màn chờ đã hiện đủ lâu. Nối tiếp bản tĩnh trong index.html.
 */
export function BootGate({ isAppReady, children }: BootGateProps) {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);
  const hasShownLongEnough = useElapsed(MIN_VISIBLE_MS, 'page-load');
  const hasWaitedTooLongForProfile = useElapsed(PROFILE_WAIT_MAX_MS, 'page-load');
  // Chốt lời hiển thị theo trang lúc mở: không đổi chữ giữa chừng khi callback chuyển trang.
  const [variant] = useState(initialVariant);
  // Đã qua màn chờ một lần thì thôi, kể cả khi sau đó phải đọc hồ sơ mới (VD đăng nhập ở tab
  // khác): không gỡ cả app xuống chỉ để hiện lại màn chờ.
  const [hasBooted, setHasBooted] = useState(false);

  if (!hasBooted) {
    const isReady =
      isAppReady &&
      hasShownLongEnough &&
      isIdentitySettled(status, roleStatusFrom(profile), hasWaitedTooLongForProfile);
    if (!isReady) return <LoadingScreen variant={variant} timeOrigin="page-load" />;
    setHasBooted(true);
  }

  return children;
}
