import { useState } from 'react';
import { signOut } from '@client/lib/auth';

const SIGN_OUT_ERROR = 'Chưa đăng xuất được, bạn thử lại nhé.';

export function SignOutButton() {
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignOut() {
    setIsSigningOut(true);
    setErrorMessage(null);
    try {
      // Thành công thì SessionProvider đổi trạng thái: trang công khai hiện lại nút "Đăng nhập",
      // còn route cần đăng nhập thì guard đưa về trang chủ và mở modal.
      await signOut();
    } catch (error) {
      console.error(error);
      setErrorMessage(SIGN_OUT_ERROR);
      setIsSigningOut(false);
    }
  }

  return (
    <>
      {errorMessage && (
        <p role="alert" className="mt-6 rounded-xl border-2 border-destructive p-3 font-medium">
          {errorMessage}
        </p>
      )}
      <button
        type="button"
        onClick={handleSignOut}
        disabled={isSigningOut}
        className="mt-6 min-h-11 w-full rounded-xl border-2 border-foreground px-5 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
      >
        {isSigningOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
      </button>
    </>
  );
}
