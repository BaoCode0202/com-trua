import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';

interface AffixInputProps extends ComponentProps<'input'> {
  /** Đơn vị đứng sau số, VD "đ". Chỉ để nhìn: nhãn của ô đã nói đơn vị. */
  suffix?: string;
  /** Class của khung ngoài (bề rộng, chiều cao). */
  frameClassName?: string;
}

// Khung giống <Input> nhưng ô nhập nằm bên trong để có chỗ cho đơn vị (mockup AdminMenu, AdminCaiDat).
const FRAME_CLASS =
  'flex h-11 w-full min-w-0 items-center gap-1 rounded-lg border-2 border-ink bg-paper px-3 focus-within:outline-2 focus-within:outline-offset-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:border-dashed has-[:disabled]:border-ink-faint has-[[aria-invalid=true]]:border-son has-[[aria-invalid=true]]:bg-danger-bg';

const INPUT_CLASS =
  'w-full min-w-0 border-0 bg-transparent p-0 text-base text-ink outline-none placeholder:text-ink-muted disabled:cursor-not-allowed disabled:text-ink-muted sm:text-[14.5px]';

/** Ô nhập có đơn vị phía sau ("40.000 đ"). Luôn có nhãn: <Label htmlFor> hoặc `aria-label`. */
export function AffixInput({ suffix, frameClassName, className, ...props }: AffixInputProps) {
  return (
    <span className={cn(FRAME_CLASS, frameClassName)}>
      <input className={cn(INPUT_CLASS, className)} {...props} />
      {suffix && (
        <span aria-hidden="true" className="flex-none font-semibold text-ink-muted">
          {suffix}
        </span>
      )}
    </span>
  );
}
