import { cn } from '@client/lib/utils';

interface LoadingDotsProps {
  className?: string;
}

const DOT_DELAY_CLASSES = ['', '[animation-delay:0.15s]', '[animation-delay:0.3s]'] as const;

/** Ba chấm nhảy sau dòng "Đang dọn mâm" (TaiTrang). Chỉ để trang trí. */
export function LoadingDots({ className }: LoadingDotsProps) {
  return (
    <span aria-hidden="true" className={cn('inline-flex', className)}>
      {DOT_DELAY_CLASSES.map((delayClass) => (
        <span key={delayClass} className={cn('inline-block animate-dot', delayClass)}>
          .
        </span>
      ))}
    </span>
  );
}
