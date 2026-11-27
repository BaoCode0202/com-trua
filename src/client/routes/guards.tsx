import { Navigate, Outlet, useLocation } from 'react-router';
import { PageStatus } from '@client/components/PageStatus';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { buildLoginSearch, HOME_PATH } from '@client/lib/login-intent';
import { decideAdminAccess, decideUserAccess, roleStatusFrom } from './access';

const LOADING_MESSAGE = 'Đang tải, chờ chút nhé…';

// Chưa đăng nhập mà mở route cần đăng nhập: về trang chủ, mở modal, nhớ nơi đang muốn tới.
function AskLogin() {
  const location = useLocation();
  const returnTo = `${location.pathname}${location.search}${location.hash}`;
  return <Navigate to={{ pathname: HOME_PATH, search: buildLoginSearch({ returnTo }) }} replace />;
}

/** Route cần đăng nhập (`/orders/*`, `/my-orders`, `/admin/*`). */
export function RequireAuth() {
  const { status } = useSession();

  const decision = decideUserAccess(status);
  if (decision === 'wait') return <PageStatus message={LOADING_MESSAGE} />;
  if (decision === 'ask-login') return <AskLogin />;
  return <Outlet />;
}

/** /admin/*: cần role admin trong profiles. Không đủ quyền thì về trang chủ. */
export function RequireAdmin() {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);

  const decision = decideAdminAccess(status, roleStatusFrom(profile));
  if (decision === 'wait') return <PageStatus message={LOADING_MESSAGE} />;
  if (decision === 'ask-login') return <AskLogin />;
  if (decision === 'to-home') return <Navigate to={HOME_PATH} replace />;
  return <Outlet />;
}
