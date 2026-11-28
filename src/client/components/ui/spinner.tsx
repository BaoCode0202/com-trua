import { cn } from '@client/lib/utils';

/** Màu vòng quay theo nền đặt nó: nền đậm (son, mực), nền xanh nhạt, nền giấy. */
type SpinnerTone = 'on-solid' | 'on-soft' | 'on-paper';
type SpinnerSize = 'sm' | 'md' | 'lg';

interface SpinnerProps {
  tone?: SpinnerTone;
  size?: SpinnerSize;
  className?: string;
}

const TONE_CLASS: Readonly<Record<SpinnerTone, string>> = {
  'on-solid': 'border-paper-raised/45 border-t-paper-raised',
  'on-soft': 'border-nui-pale border-t-nui',
  'on-paper': 'border-line-dash border-t-son',
};

const SIZE_CLASS: Readonly<Record<SpinnerSize, string>> = {
  sm: 'size-4 border-[2.5px]',
  md: 'size-5 border-[3px]',
  lg: 'size-[22px] border-[3px]',
};

/** Vòng quay trong nút đang xử lý (TrangThaiTai). Chữ của nút mới là phần được đọc lên. */
export function Spinner({ tone = 'on-solid', size = 'md', className }: SpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block flex-none animate-spinner rounded-full',
        TONE_CLASS[tone],
        SIZE_CLASS[size],
        className,
      )}
    />
  );
}
