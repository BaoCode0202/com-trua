import type { ReactNode } from 'react';
import { cn } from '@client/lib/utils';

type SealTone = 'son' | 'nui';
/** Góc xoay của dấu, tính bằng độ (PLAN mục 14.3: từ −2° đến −10°). */
type SealRotate = 0 | -2 | -3 | -7 | -10;
type SealShadow = 'none' | 'md' | 'lg';

interface SealProps {
  tone?: SealTone;
  rotate?: SealRotate;
  /** Bóng đổ khối phía sau dấu: `md` 3px, `lg` 4px. */
  shadow?: SealShadow;
  className?: string;
  children: ReactNode;
}

const TONE_CLASS: Readonly<Record<SealTone, string>> = {
  son: 'bg-son [--seal-tone:var(--color-son)]',
  nui: 'bg-nui [--seal-tone:var(--color-nui)]',
};

const ROTATE_CLASS: Readonly<Record<SealRotate, string>> = {
  0: '',
  [-2]: '-rotate-2',
  [-3]: '-rotate-3',
  [-7]: '-rotate-7',
  [-10]: '-rotate-10',
};

const SHADOW_CLASS: Readonly<Record<SealShadow, string>> = {
  none: '',
  md: '[--seal-drop:3px_3px_0_var(--color-ink)]',
  lg: '[--seal-drop:4px_4px_0_var(--color-ink)]',
};

/**
 * Dấu triện: nền màu, viền mực, viền kép trắng bên trong (đồng hồ chốt mâm, "TRÀNG AN",
 * "ĐÃ NHẬN TIỀN"). Kích thước, padding và cỡ chữ do nơi dùng quyết định qua `className`.
 */
export function Seal({ tone = 'son', rotate = -2, shadow = 'lg', className, children }: SealProps) {
  return (
    <div
      className={cn(
        'inline-flex flex-col items-center justify-center rounded-lg border-[2.5px] border-ink text-paper-raised seal-frame',
        TONE_CLASS[tone],
        ROTATE_CLASS[rotate],
        SHADOW_CLASS[shadow],
        className,
      )}
    >
      {children}
    </div>
  );
}
