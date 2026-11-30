import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router';
import { LazyBoundary } from '@client/components/LazyBoundary';
import { readLoginRequest } from '@client/lib/login-intent';

// Hộp đăng nhập tải riêng (Phase 10, giảm bundle trang chủ): chỉ tải khi URL có `?login=1`. Tải
// rồi thì giữ lại, để hộp đóng êm (hiệu ứng đóng) và mở lại ngay lần sau.
const LoginDialog = lazy(async () => {
  const module = await import('./LoginDialog');
  return { default: module.LoginDialog };
});

export function LazyLoginDialog() {
  const location = useLocation();
  const isRequested = readLoginRequest(location.search) !== null;
  const [wasRequested, setWasRequested] = useState(isRequested);
  if (isRequested && !wasRequested) setWasRequested(true);

  if (!isRequested && !wasRequested) return null;
  return (
    <LazyBoundary name="hộp đăng nhập">
      <Suspense fallback={null}>
        <LoginDialog />
      </Suspense>
    </LazyBoundary>
  );
}
