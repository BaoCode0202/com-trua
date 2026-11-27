import { useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useGoogleSignIn } from '@client/hooks/useGoogleSignIn';
import { useModalDialog } from '@client/hooks/useModalDialog';
import { useSession } from '@client/hooks/useSession';
import {
  readLoginRequest,
  readResumeCheckout,
  stripLoginParams,
  wasOpenedInApp,
} from '@client/lib/login-intent';
import {
  LOGIN_DESCRIPTION_ID,
  LOGIN_ERROR_ID,
  LOGIN_TITLE_ID,
  LoginDialogBody,
} from './LoginDialogBody';

/**
 * Modal đăng nhập (PLAN mục 15.1), bản TẠM của Phase 2: đủ luồng và trợ năng, chưa có tranh,
 * chip giỏ hàng, sheet cho mobile và nút Google theo asset chính thức (Phase 3).
 * Mở khi URL có `?login=1` và người dùng chưa đăng nhập.
 */
export function LoginDialog() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status } = useSession();
  const continueButtonRef = useRef<HTMLButtonElement>(null);
  const signIn = useGoogleSignIn();

  const request = readLoginRequest(location.search);
  const isOpen = request !== null && status === 'signed-out';
  const { dialogRef, backdropHandlers, close } = useModalDialog(isOpen, continueButtonRef);

  // Đã đăng nhập mà URL vẫn đòi mở modal: đi thẳng tới nơi muốn tới.
  if (request && status === 'signed-in') {
    return <Navigate to={request.returnTo} replace />;
  }

  function handleClose() {
    signIn.clearError();
    if (!readLoginRequest(location.search)) return;
    // App tự mở bằng một bước push thì lùi lại một bước, để nút Back không bị dư một trang.
    if (wasOpenedInApp(location.state)) navigate(-1);
    else navigate({ search: stripLoginParams(location.search) }, { replace: true });
  }

  function handleContinue() {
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={LOGIN_TITLE_ID}
      aria-describedby={describedBy}
      onClose={handleClose}
      {...backdropHandlers}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border-2 border-foreground bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <LoginDialogBody
        errorKind={errorKind}
        isRedirecting={signIn.isRedirecting}
        continueButtonRef={continueButtonRef}
        onContinue={handleContinue}
        onClose={close}
      />
    </dialog>
  );
}
