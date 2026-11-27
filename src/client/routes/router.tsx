import { createBrowserRouter, Navigate } from 'react-router';
import { LOGIN_PATH } from '@client/lib/auth';
import { AdminHomePage } from '@client/pages/admin/AdminHome';
import { HomePage } from '@client/pages/Home';
import { LoginPage } from '@client/pages/Login';
import { RedirectIfSignedIn, RequireAdmin, RequireAuth } from './guards';

// Bảng route (PLAN mục 15). Phase 2 mới có /login và hai trang giữ chỗ.
export const router = createBrowserRouter([
  {
    element: <RedirectIfSignedIn />,
    children: [{ path: LOGIN_PATH, element: <LoginPage /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <HomePage /> },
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
  { path: '*', element: <Navigate to="/" replace /> },
]);
