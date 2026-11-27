import { X } from 'lucide-react';
import type { RefObject } from 'react';
import { authErrorMessage, type AuthErrorKind } from '@client/lib/auth-error';

export const LOGIN_TITLE_ID = 'login-title';
export const LOGIN_DESCRIPTION_ID = 'login-description';
export const LOGIN_ERROR_ID = 'login-error';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

interface LoginDialogBodyProps {
  errorKind: AuthErrorKind | null;
  isRedirecting: boolean;
  continueButtonRef: RefObject<HTMLButtonElement | null>;
  onContinue: () => void;
  onClose: () => void;
}

function continueLabel(isRedirecting: boolean, hasError: boolean): string {
  if (isRedirecting) return 'Đang chuyển sang Google…';
  return hasError ? 'Thử lại với Google' : 'Tiếp tục với Google';
}

// Nội dung modal đăng nhập, lời theo mockup DangNhap. Bản tạm của Phase 2 (xem LoginDialog).
export function LoginDialogBody({
  errorKind,
  isRedirecting,
  continueButtonRef,
  onContinue,
  onClose,
}: LoginDialogBodyProps) {
  return (
    <div className="relative p-6 pt-12 text-center">
      <button
        type="button"
        aria-label="Đóng"
        onClick={onClose}
        className={`absolute top-1 right-1 grid size-11 place-items-center rounded-full ${FOCUS_RING}`}
      >
        <X aria-hidden="true" className="size-5" />
      </button>

      <p>Khoan đã nào,</p>
      <h2 id={LOGIN_TITLE_ID} className="mt-1 text-2xl font-bold">
        Đăng nhập để đặt cơm nhé
      </h2>
      <p id={LOGIN_DESCRIPTION_ID} className="mt-3">
        Dùng tài khoản Google công ty để mình biết mâm này của ai, có gì còn báo cho bạn.
      </p>

      {errorKind && (
        <p
          id={LOGIN_ERROR_ID}
          role="alert"
          className="mt-5 rounded-xl border-2 border-destructive p-3 font-medium"
        >
          {authErrorMessage(errorKind)}
        </p>
      )}

      <button
        ref={continueButtonRef}
        type="button"
        onClick={onContinue}
        disabled={isRedirecting}
        className={`mt-5 min-h-11 w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60 ${FOCUS_RING}`}
      >
        {continueLabel(isRedirecting, errorKind !== null)}
      </button>
      <p className="mt-4 text-sm">Chỉ nhận tài khoản @ticketbox.vn · chỉ lấy tên và email</p>
    </div>
  );
}
