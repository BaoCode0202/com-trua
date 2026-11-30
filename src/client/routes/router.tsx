import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { ADMIN_MENU_PATH } from '@client/lib/admin/admin-paths';
import { AUTH_CALLBACK_PATH, HOME_PATH } from '@client/lib/login-intent';
import { PRIVACY_PATH } from '@client/lib/privacy';
import {
  MY_ORDERS_PATH,
  ORDER_PAY_ROUTE,
  ORDER_SUCCESS_ROUTE,
} from '@client/lib/orders/order-paths';
import { AuthCallbackPage } from '@client/pages/AuthCallback';
import { HomePage } from '@client/pages/Home';
import { RouteErrorScreen } from '@client/pages/RouteErrorScreen';
import { RequireAdmin, RequireAuth } from './guards';
import { RootLayout } from './RootLayout';

// Trang admin tải riêng (lazy): người đặt cơm bình thường không phải tải mã của admin.
async function loadAdminLayout() {
  const { AdminLayout } = await import('@client/components/admin/AdminLayout');
  return { Component: AdminLayout };
}

async function loadAdminMenu() {
  const { AdminMenuPage } = await import('@client/pages/admin/menu/AdminMenuPage');
  return { Component: AdminMenuPage };
}

async function loadAdminOrders() {
  const { AdminOrdersPage } = await import('@client/pages/admin/orders/AdminOrdersPage');
  return { Component: AdminOrdersPage };
}

async function loadAdminSettings() {
  const { AdminSettingsPage } = await import('@client/pages/admin/settings/AdminSettingsPage');
  return { Component: AdminSettingsPage };
}

const TO_ADMIN_MENU = <Navigate to={ADMIN_MENU_PATH} replace />;

// Trang thanh toán, trang thành công và "Đơn của tôi" cũng tải riêng: trang chủ không cần.
async function loadOrderPay() {
  const { OrderPayPage } = await import('@client/pages/orders/OrderPayPage');
  return { Component: OrderPayPage };
}

async function loadOrderSuccess() {
  const { OrderSuccessPage } = await import('@client/pages/orders/OrderSuccessPage');
  return { Component: OrderSuccessPage };
}

async function loadMyOrders() {
  const { MyOrdersPage } = await import('@client/pages/my-orders/MyOrdersPage');
  return { Component: MyOrdersPage };
}

// Trang 404 cũng tải riêng: hiếm khi cần nên không nằm trong mã của trang chủ.
async function loadNotFound() {
  const { NotFoundPage } = await import('@client/pages/not-found/NotFoundPage');
  return { Component: NotFoundPage };
}

// Chính sách quyền riêng tư: công khai (không cần đăng nhập), tải riêng.
async function loadPrivacy() {
  const { PrivacyPage } = await import('@client/pages/privacy/PrivacyPage');
  return { Component: PrivacyPage };
}

async function loadAdminNotFound() {
  const { AdminNotFoundPage } = await import('@client/pages/not-found/AdminNotFoundPage');
  return { Component: AdminNotFoundPage };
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
      { path: PRIVACY_PATH, lazy: loadPrivacy },
      {
        element: <RequireAuth />,
        children: [
          { path: ORDER_PAY_ROUTE, lazy: loadOrderPay },
          { path: ORDER_SUCCESS_ROUTE, lazy: loadOrderSuccess },
          { path: MY_ORDERS_PATH, lazy: loadMyOrders },
          {
            path: '/admin',
            element: <RequireAdmin />,
            children: [
              {
                lazy: loadAdminLayout,
                children: [
                  { index: true, element: TO_ADMIN_MENU },
                  { path: 'menu', lazy: loadAdminMenu },
                  { path: 'orders', lazy: loadAdminOrders },
                  { path: 'settings', lazy: loadAdminSettings },
                  // Đường dẫn admin lạ: trang 404 ngay trong khung admin.
                  { path: '*', lazy: loadAdminNotFound },
                ],
              },
            ],
          },
        ],
      },
      ...DEV_ROUTES,
      { path: '*', lazy: loadNotFound },
    ],
  },
]);
