import { useState } from 'react';
import { useLocation } from 'react-router';
import { signInWithGoogle } from '@client/lib/auth';
import { authErrorMessage, readAuthError } from '@client/lib/auth-error';

// Phase 2: chỉ đủ chức năng. Tranh Tràng An, font và màu "Mâm cơm Ninh Bình" làm ở Phase 3.
export function LoginPage() {
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const callbackError = readAuthError(
    new URL(`${location.pathname}${location.search}${location.hash}`, window.location.origin),
  );
  const errorMessage = submitError ?? (callbackError ? authErrorMessage(callbackError) : null);

  async function handleSignIn() {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // Thành công thì trình duyệt rời sang trang Google, không cần bật lại nút.
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
      setSubmitError(authErrorMessage('login-failed'));
      setIsSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section aria-labelledby="login-heading" className="w-full max-w-sm text-center">
        <h1 id="login-heading" className="text-3xl font-bold">
          Cơm Trưa nhà mình
        </h1>
        <p className="mt-3">Đăng nhập bằng tài khoản công ty để đặt cơm nhé.</p>

        {errorMessage && (
          <p role="alert" className="mt-6 rounded-xl border-2 border-destructive p-3 font-medium">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          disabled={isSubmitting}
          className="mt-6 min-h-11 w-full rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {isSubmitting ? 'Đang mở Google…' : 'Đăng nhập bằng Google (@ticketbox.vn)'}
        </button>
      </section>
    </main>
  );
}
