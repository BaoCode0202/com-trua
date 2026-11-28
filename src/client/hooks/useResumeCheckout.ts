import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { readResumeCheckout } from '@client/lib/login-intent';
import { useSession } from './useSession';

/**
 * Đăng nhập xong (từ nút "Đặt cơm thôi!") thì tự đặt đơn với giỏ cũ, không bắt bấm lại
 * (PLAN mục 9). Cờ chỉ đến từ history state do app đặt; xoá cờ TRƯỚC khi gửi để tải lại trang
 * hay bấm Back không đặt thêm lần nữa. Idempotency key của giỏ chặn việc tạo trùng đơn.
 *
 * `isReady`: menu đã tải xong (submit tự kiểm tra mâm còn mở, giỏ không rỗng, đúng menu).
 */
export function useResumeCheckout(isReady: boolean, submit: () => void): void {
  const location = useLocation();
  const navigate = useNavigate();
  const { status } = useSession();
  const hasResumedRef = useRef(false);
  const shouldResume = readResumeCheckout(location.state);

  useEffect(() => {
    if (!shouldResume || hasResumedRef.current) return;
    if (status !== 'signed-in' || !isReady) return;
    hasResumedRef.current = true;
    void navigate(
      { pathname: location.pathname, search: location.search, hash: location.hash },
      { replace: true, state: null },
    );
    submit();
  }, [
    isReady,
    location.hash,
    location.pathname,
    location.search,
    navigate,
    shouldResume,
    status,
    submit,
  ]);
}
