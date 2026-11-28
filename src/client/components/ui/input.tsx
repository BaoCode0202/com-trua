import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';

// Ô nhập của mockup cao 44px, chữ 14.5px. Dưới `sm` giữ chữ 16px để iOS không tự phóng to khi focus.
const FIELD_CLASS =
  'h-11 w-full min-w-0 rounded-lg border-2 border-ink bg-paper px-3 text-base text-ink placeholder:text-ink-muted disabled:cursor-not-allowed disabled:border-dashed disabled:border-ink-faint disabled:text-ink-muted aria-invalid:border-son aria-invalid:bg-danger-bg sm:text-[14.5px]';

/** Ô nhập một dòng. Luôn đi kèm <Label htmlFor>. */
export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return <input type={type} className={cn(FIELD_CLASS, className)} {...props} />;
}

/** Ô nhập nhiều dòng (ghi chú lý do ở trang admin), cùng dáng với <Input>. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(FIELD_CLASS, 'h-auto min-h-[88px] resize-y py-2.5 leading-normal', className)}
      {...props}
    />
  );
}

/** Ô chọn dùng <select> gốc của trình duyệt, cùng dáng với <Input>. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(FIELD_CLASS, 'cursor-pointer', className)} {...props} />;
}

/** Ô đánh dấu gốc của trình duyệt, tô xanh núi. Bọc trong <label> cao tối thiểu 44px. */
export function Checkbox({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="checkbox"
      className={cn('m-0 size-5 flex-none cursor-pointer accent-nui', className)}
      {...props}
    />
  );
}
