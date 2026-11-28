import { useState } from 'react';
import { Button } from '@client/components/ui/button';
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
    <div className="flex flex-col items-start gap-3">
      {errorMessage && (
        <p
          role="alert"
          className="m-0 rounded-xl border-2 border-ink bg-danger-bg px-3.5 py-3 text-[14.5px] font-semibold text-danger-ink"
        >
          {errorMessage}
        </p>
      )}
      <Button
        variant="outline"
        size="lg"
        onClick={handleSignOut}
        isBusy={isSigningOut}
        busyLabel="Đang đăng xuất…"
      >
        Đăng xuất
      </Button>
    </div>
  );
}
