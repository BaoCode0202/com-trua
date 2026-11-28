import type { ReactNode } from 'react';
import { Label } from '@client/components/ui/label';
import { cn } from '@client/lib/utils';

/** Thuộc tính trợ năng mà ô nhập cần nhận từ FormField. */
export interface FieldA11yProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

interface FormFieldProps {
  id: string;
  label: string;
  /** Câu báo lỗi dưới ô; có lỗi thì ô được đánh dấu `aria-invalid`. */
  error?: string;
  /** Gợi ý cách nhập, đặt dưới ô. */
  hint?: string;
  className?: string;
  /** Vẽ ô nhập, gắn các thuộc tính trợ năng được truyền vào. */
  children: (a11y: FieldA11yProps) => ReactNode;
}

/** Nhãn + ô nhập + gợi ý + lỗi, nối với nhau bằng id (form món và trang Cài đặt). */
export function FormField({ id, label, error, hint, className, children }: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ');

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <Label htmlFor={id} className="text-[13.5px]">
        {label}
      </Label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <p id={hintId} className="m-0 text-[12.5px] text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="m-0 text-[12.5px] font-semibold text-son-dark">
          {error}
        </p>
      )}
    </div>
  );
}
