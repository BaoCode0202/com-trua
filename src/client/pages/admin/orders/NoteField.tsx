import { useId } from 'react';
import { Textarea } from '@client/components/ui/input';
import { Label } from '@client/components/ui/label';
import { cn } from '@client/lib/utils';
import { MAX_ADMIN_NOTE_LENGTH } from '@shared/admin-operations';

interface NoteFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Câu báo lỗi dưới ô (từ schema dùng chung). */
  error: string | null;
  /** Dòng nhỏ cạnh bộ đếm, VD "Người đặt có thể xem lý do này." */
  hint?: string;
  isRequired?: boolean;
  className?: string;
}

/**
 * Ô ghi chú lý do của các hộp admin (hủy đơn, hoàn tay, bỏ qua giao dịch): bộ đếm ký tự, gợi ý và
 * lỗi đều nối với ô bằng aria-describedby.
 */
export function NoteField({
  label,
  value,
  onChange,
  placeholder,
  error,
  hint,
  isRequired = false,
  className,
}: NoteFieldProps) {
  const id = useId();
  const counterId = `${id}-count`;
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-[13.5px]">
        {label}
      </Label>
      <Textarea
        id={id}
        value={value}
        maxLength={MAX_ADMIN_NOTE_LENGTH}
        placeholder={placeholder}
        required={isRequired}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${counterId} ${errorId}` : counterId}
        onChange={(event) => onChange(event.target.value)}
        className={className}
      />
      <span
        id={counterId}
        className={cn(
          'flex gap-3 text-[12.5px] text-ink-muted',
          hint ? 'justify-between' : 'justify-end',
        )}
      >
        {hint && <span>{hint}</span>}
        <span className="tabular-nums">
          {value.length}/{MAX_ADMIN_NOTE_LENGTH}
        </span>
      </span>
      {error && (
        <p id={errorId} role="alert" className="m-0 text-[12.5px] font-semibold text-son-dark">
          {error}
        </p>
      )}
    </div>
  );
}
