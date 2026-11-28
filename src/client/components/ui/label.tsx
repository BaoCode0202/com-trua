import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';

interface LabelProps extends ComponentProps<'label'> {
  /** `hand`: nhãn viết tay cho ô ghi chú ("Ghi chú (đặt hộ ai?)"). */
  variant?: 'plain' | 'hand';
}

const VARIANT_CLASS = {
  plain: 'text-[13px] font-bold text-ink',
  hand: 'font-hand text-lg text-ink-soft sm:text-xl',
} as const;

/** Nhãn của ô nhập. Bắt buộc có `htmlFor` trỏ tới id của ô. */
export function Label({ variant = 'plain', className, ...props }: LabelProps) {
  return <label className={cn(VARIANT_CLASS[variant], className)} {...props} />;
}
