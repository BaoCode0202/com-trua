import { Navigate, Outlet, useLocation } from 'react-router';
import { PageStatus } from '@client/components/PageStatus';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { LOGIN_PATH } from '@client/lib/auth';
import { hasAuthErrorParams } from '@client/lib/auth-error';
import { decideAdminAccess, decideLoginAccess, decideUserAccess, roleStatusFrom } from './access';

const HOME_PATH = '/';
const LOADING_MESSAGE = 'Đang tải, chờ chút nhé…';

// Supabase có thể trả lỗi đăng nhập về trang gốc: giữ lại tham số lỗi để trang /login hiển thị.
function useLoginTarget() {
  const location = useLocation();
  if (!hasAuthErrorParams(location.search, location.hash)) return LOGIN_PATH;
  return { pathname: LOGIN_PATH, search: location.search, hash: location.hash };
}

/** Trang người dùng: cần đăng nhập. */
export function RequireAuth() {
  const { status } = useSession();
  const loginTarget = useLoginTarget();

  const decision = decideUserAccess(status);
  if (decision === 'wait') return <PageStatus message={LOADING_MESSAGE} />;
  if (decision === 'to-login') return <Navigate to={loginTarget} replace />;
  return <Outlet />;
}

/** /admin/*: cần role admin trong profiles. Không đủ quyền thì đẩy về trang chủ. */
export function RequireAdmin() {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);

  const decision = decideAdminAccess(status, roleStatusFrom(profile));
  if (decision === 'wait') return <PageStatus message={LOADING_MESSAGE} />;
  if (decision === 'to-login') return <Navigate to={LOGIN_PATH} replace />;
  if (decision === 'to-home') return <Navigate to={HOME_PATH} replace />;
  return <Outlet />;
}

/** /login: đã đăng nhập rồi thì chuyển về trang chủ. */
export function RedirectIfSignedIn() {
  const { status } = useSession();

  const decision = decideLoginAccess(status);
  if (decision === 'wait') return <PageStatus message={LOADING_MESSAGE} />;
  if (decision === 'to-home') return <Navigate to={HOME_PATH} replace />;
  return <Outlet />;
}
