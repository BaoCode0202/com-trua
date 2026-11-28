import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';
import { buttonVariants, type ButtonVariantProps } from './button-variants';
import { Spinner } from './spinner';

interface ButtonProps extends ComponentProps<'button'>, ButtonVariantProps {
  /** Đang gửi: nút bị khoá, hiện vòng quay và đổi chữ sang `busyLabel` (PLAN mục 15.10). */
  isBusy?: boolean;
  /** Chữ lúc đang gửi, VD "Đang dọn mâm…". Bỏ trống thì giữ chữ cũ. */
  busyLabel?: string;
}

const SPINNER_SIZE = { lg: 'md', md: 'sm', sm: 'sm', pill: 'sm' } as const;
const SPINNER_TONE = {
  primary: 'on-solid',
  ink: 'on-solid',
  outline: 'on-paper',
  soft: 'on-soft',
  text: 'on-paper',
} as const;

/** Nút của design system. Muốn một đường link trông như nút thì dùng `buttonVariants`. */
export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  isBusy = false,
  busyLabel,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      data-busy={isBusy ? '' : undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {isBusy && (
        <Spinner tone={SPINNER_TONE[variant ?? 'primary']} size={SPINNER_SIZE[size ?? 'md']} />
      )}
      {isBusy ? (busyLabel ?? children) : children}
    </button>
  );
}
