import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PageStatus } from '@client/components/PageStatus';
import { useElapsed } from '@client/hooks/useElapsed';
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
/** Chờ quá lâu thì hiện nút "Tải lại" (PLAN mục 15.10). */
const SLOW_AFTER_MS = 8000;

/**
 * /auth/callback (PLAN mục 9): Supabase đưa người dùng về đây sau khi qua Google.
 * Đợi có phiên rồi quay về nơi người dùng đang định tới; lỗi thì mở lại modal đăng nhập.
 * Màn chờ đúng design (`TaiTrang`) làm ở Phase 3.
 */
export function AuthCallbackPage() {
  const location = useLocation();
  const { status } = useSession();
  const isSlow = useElapsed(SLOW_AFTER_MS);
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

  if (outcome === 'wait') {
    return (
      <PageStatus message="Đang xác nhận đăng nhập…">
        {isSlow && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 min-h-11 rounded-xl border-2 border-foreground px-5 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Tải lại
          </button>
        )}
      </PageStatus>
    );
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
