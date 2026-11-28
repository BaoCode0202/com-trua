import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useGoogleSignIn } from '@client/hooks/useGoogleSignIn';
import { useSession } from '@client/hooks/useSession';
import {
  readLoginRequest,
  readResumeCheckout,
  stripLoginParams,
  wasOpenedInApp,
} from '@client/lib/login-intent';
import { LOGIN_DESCRIPTION_ID, LOGIN_ERROR_ID } from './LoginDialogBody';

/**
 * Trạng thái và hành động của hộp đăng nhập, đọc từ URL (`?login=1…`) và phiên đăng nhập.
 * Tách khỏi LoginDialog để phần giao diện chỉ còn việc vẽ.
 */
export function useLoginDialog() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status } = useSession();
  const continueButtonRef = useRef<HTMLButtonElement>(null);
  const signIn = useGoogleSignIn();

  const request = readLoginRequest(location.search);
  const isOpen = request !== null && status === 'signed-out';
  // Đã đăng nhập mà URL vẫn đòi mở hộp: đi thẳng tới nơi muốn tới.
  const redirectTo = request && status === 'signed-in' ? request.returnTo : null;

  function close() {
    signIn.clearError();
    if (!readLoginRequest(location.search)) return;
    // App tự mở bằng một bước push thì lùi lại một bước, để nút Back không bị dư một trang.
    if (wasOpenedInApp(location.state)) navigate(-1);
    else navigate({ search: stripLoginParams(location.search) }, { replace: true });
  }

  function continueWithGoogle() {
    if (!request) return;
    // Cờ đặt đơn tiếp chỉ lấy từ history state do app đặt, không lấy từ URL.
    const resumeCheckout = readResumeCheckout(location.state);
    void signIn.start({ returnTo: request.returnTo, resumeCheckout });
  }

  const errorKind = signIn.error ?? request?.error ?? null;
  // Lỗi có sẵn lúc mở hộp không được `role="alert"` đọc lên, nên gắn thêm vào phần mô tả.
  const describedBy = errorKind
    ? `${LOGIN_ERROR_ID} ${LOGIN_DESCRIPTION_ID}`
    : LOGIN_DESCRIPTION_ID;

  return {
    isOpen,
    redirectTo,
    errorKind,
    describedBy,
    isRedirecting: signIn.isRedirecting,
    continueButtonRef,
    close,
    continueWithGoogle,
    clearError: signIn.clearError,
  };
}
