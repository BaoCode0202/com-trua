import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AUTH_CALLBACK_PATH, HOME_PATH } from '@client/lib/login-intent';
import { AuthCallbackPage } from '@client/pages/AuthCallback';
import { HomePage } from '@client/pages/Home';
import { RouteErrorScreen } from '@client/pages/RouteErrorScreen';
import { RequireAdmin, RequireAuth } from './guards';
import { RootLayout } from './RootLayout';

// Trang admin tải riêng (lazy): người đặt cơm bình thường không phải tải mã của admin.
async function loadAdminHome() {
  const { AdminHomePage } = await import('@client/pages/admin/AdminHome');
  return { Component: AdminHomePage };
}

async function loadKitchenSink() {
  const { KitchenSinkPage } = await import('@client/pages/dev/KitchenSink');
  return { Component: KitchenSinkPage };
}

// Trang xem toàn bộ design system (PLAN Phase 3). Chỉ có ở DEV: bản production không có route
// này và Vite bỏ luôn mã của trang khỏi bundle.
const DEV_ROUTES: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/dev/kitchen-sink', lazy: loadKitchenSink }]
  : [];

// Bảng route (PLAN mục 15). Không có trang đăng nhập riêng: modal mở theo `?login=1`.
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    // Lỗi ở bất kỳ trang nào (kể cả không tải được trang admin tải riêng) hiện màn lỗi tiếng Việt
    // có nút "Tải lại", thay cho màn lỗi tiếng Anh mặc định của React Router.
    errorElement: <RouteErrorScreen />,
    children: [
      { path: HOME_PATH, element: <HomePage /> },
      { path: AUTH_CALLBACK_PATH, element: <AuthCallbackPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            path: '/admin',
            element: <RequireAdmin />,
            children: [
              { index: true, lazy: loadAdminHome },
              { path: '*', lazy: loadAdminHome },
            ],
          },
        ],
      },
      ...DEV_ROUTES,
      { path: '*', element: <Navigate to={HOME_PATH} replace /> },
    ],
  },
]);
