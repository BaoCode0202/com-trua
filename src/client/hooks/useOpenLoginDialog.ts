import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { buildLoginSearch, type LoginNavigationState } from '@client/lib/login-intent';

/**
 * Trả về hàm mở hộp đăng nhập ngay trên trang đang xem: thêm `?login=1` bằng một bước push,
 * nhớ trang hiện tại để đăng nhập xong quay lại.
 */
export function useOpenLoginDialog(): () => void {
  const location = useLocation();
  const navigate = useNavigate();

  return useCallback(() => {
    const returnTo = `${location.pathname}${location.search}`;
    const state: LoginNavigationState = { openedInApp: true };
    // Giữ nguyên tham số riêng của trang; đóng modal thì lùi lại đúng một bước lịch sử.
    navigate({ search: buildLoginSearch({ returnTo }, location.search) }, { state });
  }, [location.pathname, location.search, navigate]);
}
