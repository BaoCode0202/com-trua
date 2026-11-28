import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';

/**
 * - `card`: thẻ món (bo 20, bóng 5px)
 * - `panel`: khối lớn như "Mâm của bạn", khung QR (bo 24, bóng 6px)
 * - `tile`: thẻ hàng ngang trên mobile (bo 18, viền 2px, bóng 3px)
 */
type CardVariant = 'card' | 'panel' | 'tile';

interface CardProps extends ComponentProps<'div'> {
  variant?: CardVariant;
}

const VARIANT_CLASS: Readonly<Record<CardVariant, string>> = {
  card: 'rounded-4xl border-[2.5px] shadow-xl',
  panel: 'rounded-6xl border-[2.5px] shadow-2xl',
  tile: 'rounded-3xl border-2 shadow-md',
};

/** Thẻ giấy nổi viền mực, bóng đổ khối. Nội dung tự đặt padding. */
export function Card({ variant = 'card', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'overflow-hidden border-ink bg-paper-raised text-ink',
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    />
  );
}

/** Dải tiêu đề xanh núi ở đầu thẻ ("Mâm của bạn", "Mã QR thanh toán"). */
export function CardBand({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 bg-nui px-[18px] py-3.5 font-display text-xl leading-tight font-extrabold text-paper-raised',
        className,
      )}
      {...props}
    />
  );
}
