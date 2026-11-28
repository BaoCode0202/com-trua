import { BatMenLam } from '@client/components/brand/BatMenLam';
import { cn } from '@client/lib/utils';
import { LoadingDots } from './LoadingDots';

interface QrLoadingProps {
  className?: string;
}

const FINDER_CORNERS = ['top-3.5 left-3.5', 'top-3.5 right-3.5', 'bottom-3.5 left-3.5'] as const;

/**
 * Khung QR nhấp nháy có bát cơm bốc khói, hiện trong lúc tạo đơn và chờ ảnh VietQR
 * (TrangThaiTai). Đặt trong vùng có `role="status"` và `aria-busy="true"`.
 */
export function QrLoading({ className }: QrLoadingProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3.5', className)}>
      <div className="skeleton-shimmer relative size-[230px] rounded-3xl border-[2.5px] border-ink shadow-lg shadow-nui [--skeleton-light:var(--color-paper-raised)]">
        {FINDER_CORNERS.map((corner) => (
          <span
            key={corner}
            aria-hidden="true"
            className={cn(
              'absolute z-10 size-[46px] rounded-sm border-[6px] border-line-dash',
              corner,
            )}
          />
        ))}
        <BatMenLam
          steaming
          detail="plain"
          className="absolute top-1/2 left-1/2 z-10 size-24 -translate-1/2"
        />
      </div>
      <p className="m-0 flex items-end gap-0.5 font-hand text-[22px] leading-none text-ink-soft">
        <span>Đang tạo mã QR</span>
        <LoadingDots />
      </p>
    </div>
  );
}
