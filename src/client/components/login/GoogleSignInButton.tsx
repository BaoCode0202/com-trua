import type { RefObject } from 'react';
import { GoogleMark } from '@client/components/brand/GoogleMark';
import { PRESSABLE_CLASS } from '@client/components/ui/button-variants';
import { Spinner } from '@client/components/ui/spinner';
import { cn } from '@client/lib/utils';

interface GoogleSignInButtonProps {
  /** Đang chuyển sang trang đăng nhập của Google: nút bị khoá, hiện vòng quay. */
  isRedirecting: boolean;
  /** Lần trước vừa lỗi: chữ đổi thành "Thử lại với Google". */
  isRetry: boolean;
  onClick: () => void;
  ref?: RefObject<HTMLButtonElement | null>;
}

// Kích thước theo bề rộng hộp đăng nhập: sheet mobile 54px, modal desktop 58px (DangNhap).
const SHAPE_CLASS =
  'flex h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border-[2.5px] border-ink font-display font-extrabold @md:h-[58px] @md:gap-3';
const IDLE_CLASS = cn(
  PRESSABLE_CLASS,
  'cursor-pointer bg-white text-lg text-ink shadow-md @md:text-[19px] @md:shadow-lg',
);
const REDIRECTING_CLASS = 'cursor-progress bg-paper-deep text-[17px] text-ink-soft @md:text-lg';

function buttonLabel(isRedirecting: boolean, isRetry: boolean): string {
  if (isRedirecting) return 'Đang chuyển sang Google…';
  return isRetry ? 'Thử lại với Google' : 'Tiếp tục với Google';
}

/**
 * Nút đăng nhập Google (PLAN mục 15.1). Theo hướng dẫn thương hiệu "Sign in with Google":
 * chữ G bốn màu chính thức, không tô lại, đặt trên nền trắng; bao quanh là viền mực và bóng đổ
 * khối của design system.
 */
export function GoogleSignInButton({
  isRedirecting,
  isRetry,
  onClick,
  ref,
}: GoogleSignInButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={isRedirecting}
      aria-busy={isRedirecting || undefined}
      className={cn(SHAPE_CLASS, isRedirecting ? REDIRECTING_CLASS : IDLE_CLASS)}
    >
      {isRedirecting ? (
        <Spinner tone="on-paper" size="lg" />
      ) : (
        <GoogleMark className="size-[22px] @md:size-6" />
      )}
      {buttonLabel(isRedirecting, isRetry)}
    </button>
  );
}
