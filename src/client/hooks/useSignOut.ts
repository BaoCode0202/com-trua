import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { signOut } from '@client/lib/auth';
import { HOME_PATH } from '@client/lib/login-intent';
import { showToast } from '@client/lib/toast';

const SIGN_OUT_ERROR = 'Chưa đăng xuất được, bạn thử lại nhé.';

/**
 * Đăng xuất (mục "Đăng xuất" trong menu tài khoản). Về trang chủ trước rồi mới thoát phiên: nếu
 * thoát ngay tại route cần đăng nhập (VD /my-orders) thì guard tưởng là chưa đăng nhập và bật hộp
 * "Đăng nhập để đặt cơm nhé", trong khi người ta vừa chủ động thoát. Lỗi thì báo bằng toast (menu
 * đã đóng nên không còn chỗ hiện lỗi tại chỗ).
 */
export function useSignOut(): () => Promise<void> {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useCallback(async () => {
    try {
      if (pathname !== HOME_PATH) await navigate(HOME_PATH);
      await signOut();
    } catch (error) {
      console.error(error);
      showToast({ kind: 'error', title: SIGN_OUT_ERROR });
    }
  }, [navigate, pathname]);
}
