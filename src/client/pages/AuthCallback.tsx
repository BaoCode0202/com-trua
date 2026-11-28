import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { LoadingScreen } from '@client/components/loading/LoadingScreen';
import { useSession } from '@client/hooks/useSession';
import { readAuthError } from '@client/lib/auth-error';
import {
  buildLoginSearch,
  clearLoginIntent,
  HOME_PATH,
  readLoginIntent,
  type LoginNavigationState,
} from '@client/lib/login-intent';
import { decideCallbackOutcome } from '@client/routes/access';

const AUTH_CODE_PARAM = 'code';

/**
 * /auth/callback (PLAN mục 9): Supabase đưa người dùng về đây sau khi qua Google.
 * Đợi có phiên rồi quay về nơi người dùng đang định tới; lỗi thì mở lại modal đăng nhập.
 */
export function AuthCallbackPage() {
  const location = useLocation();
  const { status } = useSession();
  // Đọc ý định MỘT lần lúc vào trang: sau khi đã xoá khỏi sessionStorage, các lần render sau
  // (do Supabase bắn thêm sự kiện) vẫn giữ đúng nơi cần quay về.
  const [intent] = useState(() => readLoginIntent());
  const navigationState = useMemo<LoginNavigationState>(
    () => ({ resumeCheckout: intent.resumeCheckout }),
    [intent.resumeCheckout],
  );

  const authError = readAuthError(location.search, location.hash);
  const hasAuthCode = new URLSearchParams(location.search).has(AUTH_CODE_PARAM);
  const outcome = decideCallbackOutcome(status, authError, hasAuthCode);

  useEffect(() => {
    // Ý định chỉ dùng một lần: xong việc (dù thành công hay lỗi) thì xoá khỏi sessionStorage.
    if (outcome !== 'wait') clearLoginIntent();
  }, [outcome]);

  // Màn chờ `TaiTrang`, biến thể "Sau khi đăng nhập"; chờ quá 8 giây thì có nút "Tải lại".
  if (outcome === 'wait') {
    return <LoadingScreen variant="auth" timeOrigin="page-load" />;
  }

  // `resumeCheckout` để trang đích tự đặt đơn với giỏ cũ (Phase 5 mới dùng tới).
  if (outcome === 'continue') {
    return <Navigate to={intent.returnTo} replace state={navigationState} />;
  }

  if (outcome === 'failed') {
    // Mở lại modal ở trạng thái lỗi, giữ nguyên ý định để lần thử lại vẫn về đúng chỗ.
    const error = authError ?? 'login-failed';
    const search = buildLoginSearch({ returnTo: intent.returnTo, error });
    return <Navigate to={{ pathname: HOME_PATH, search }} replace state={navigationState} />;
  }

  return <Navigate to={HOME_PATH} replace />;
}
