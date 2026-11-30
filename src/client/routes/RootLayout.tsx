import { Navigate, Outlet, useLocation } from 'react-router';
import { RouteProgressBar } from '@client/components/loading/RouteProgressBar';
import { LazyLoginDialog } from '@client/components/login/LazyLoginDialog';
import { readAuthError } from '@client/lib/auth-error';
import { buildLoginSearch, HOME_PATH } from '@client/lib/login-intent';

// Khung chung của mọi trang: thanh chuyển trang + nội dung trang + modal đăng nhập
// (mở theo `?login=1`).
export function RootLayout() {
  const location = useLocation();

  // Supabase trả lỗi đăng nhập về /auth/callback. Nếu redirect bị từ chối, nó rơi về Site URL
  // (trang chủ): gom lại thành modal ở trạng thái lỗi. Chỉ xử lý ở trang chủ để không đụng
  // tới tham số `error` riêng của các trang khác.
  const strayAuthError =
    location.pathname === HOME_PATH ? readAuthError(location.search, location.hash) : null;
  if (strayAuthError) {
    const search = buildLoginSearch({ error: strayAuthError });
    return <Navigate to={{ pathname: HOME_PATH, search }} replace />;
  }

  return (
    <>
      <RouteProgressBar />
      <Outlet />
      <LazyLoginDialog />
    </>
  );
}
