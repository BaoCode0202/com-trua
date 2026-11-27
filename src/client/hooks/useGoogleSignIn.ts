import { useEffect, useState } from 'react';
import { signInWithGoogle } from '@client/lib/auth';
import type { AuthErrorKind } from '@client/lib/auth-error';
import type { LoginIntent } from '@client/lib/login-intent';

/** Trạng thái của nút "Tiếp tục với Google": đang chuyển sang Google, hoặc lỗi khi bắt đầu. */
export function useGoogleSignIn() {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState<AuthErrorKind | null>(null);

  useEffect(() => {
    // Bấm Back từ trang Google: trình duyệt khôi phục trang cũ, phải bật lại nút.
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setIsRedirecting(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  async function start(intent: LoginIntent): Promise<void> {
    setIsRedirecting(true);
    setError(null);
    try {
      // Thành công thì trình duyệt rời sang trang Google.
      await signInWithGoogle(intent);
    } catch (cause) {
      console.error(cause);
      setError('login-failed');
      setIsRedirecting(false);
    }
  }

  return { isRedirecting, error, start, clearError: () => setError(null) };
}
