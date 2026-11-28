import type { ComponentProps } from 'react';
import { Icon, type IconName } from '@client/components/ui/icon';
import { Spinner } from '@client/components/ui/spinner';
import { cn } from '@client/lib/utils';

interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children' | 'aria-label'> {
  /** Tên nút đọc lên cho trình đọc màn hình, VD "Sửa món Cá kho riềng". */
  label: string;
  icon: IconName;
  /** `outlined`: viền mực (nút "Bỏ" trong bảng). `ghost`: không viền (nút trong thư viện món). */
  variant?: 'outlined' | 'ghost';
  isBusy?: boolean;
}

const VARIANT_CLASS = {
  outlined:
    'border-2 border-ink bg-transparent disabled:border-line-dash disabled:opacity-40 hover:not-disabled:bg-paper-deep',
  ghost: 'text-ink-soft hover:bg-paper-deep hover:text-ink disabled:opacity-40',
} as const;

/** Nút vuông 44px chỉ có icon (AdminMenu). Luôn có `label` vì icon không tự đọc được. */
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  isBusy = false,
  disabled,
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-busy={isBusy || undefined}
      disabled={disabled || isBusy}
      className={cn(
        'inline-flex size-11 flex-none cursor-pointer items-center justify-center rounded-md text-ink transition-transform duration-100 active:scale-90 disabled:cursor-not-allowed disabled:active:scale-100',
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    >
      {isBusy ? (
        <Spinner tone="on-paper" size="sm" />
      ) : (
        <Icon name={icon} strokeWidth={2.2} className="size-[18px]" />
      )}
    </button>
  );
}
