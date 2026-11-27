import { createBrowserRouter, Navigate } from 'react-router';
import { AUTH_CALLBACK_PATH, HOME_PATH } from '@client/lib/login-intent';
import { AdminHomePage } from '@client/pages/admin/AdminHome';
import { AuthCallbackPage } from '@client/pages/AuthCallback';
import { HomePage } from '@client/pages/Home';
import { RequireAdmin, RequireAuth } from './guards';
import { RootLayout } from './RootLayout';

// Bảng route (PLAN mục 15). Không có trang đăng nhập riêng: modal mở theo `?login=1`.
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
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
              { index: true, element: <AdminHomePage /> },
              { path: '*', element: <AdminHomePage /> },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to={HOME_PATH} replace /> },
    ],
  },
]);
