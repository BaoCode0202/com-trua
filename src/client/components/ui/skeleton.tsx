import { cn } from '@client/lib/utils';

interface SkeletonProps {
  /** `raised`: dải sáng màu giấy nổi, dùng khi khối nằm trên thẻ trắng ngà (khung QR). */
  tone?: 'paper' | 'raised';
  /** Kích thước và bo góc của khối. */
  className?: string;
}

/**
 * Khối giữ chỗ nhấp nháy màu giấy (TrangThaiTai). Chỉ để trang trí: vùng chứa nó mới mang
 * `role="status"` và `aria-busy="true"`.
 */
export function Skeleton({ tone = 'paper', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'skeleton-shimmer block rounded-sm',
        tone === 'raised' && '[--skeleton-light:var(--color-paper-raised)]',
        className,
      )}
    />
  );
}
