import { useNavigation } from 'react-router';
import { cn } from '@client/lib/utils';

interface RouteProgressTrackProps {
  className?: string;
}

/** Phần nhìn thấy của thanh chuyển trang, tách ra để trang kitchen-sink xem trước được. */
export function RouteProgressTrack({ className }: RouteProgressTrackProps) {
  return (
    <div
      role="progressbar"
      aria-label="Đang chuyển trang"
      className={cn('h-1.5 overflow-hidden bg-skeleton', className)}
    >
      <span className="block h-full w-2/5 animate-slide lua-stripes [--stripe-width:7px] [animation-duration:1.4s]" />
    </div>
  );
}

/**
 * Thanh sọc lúa mảnh chạy trên cùng khi đổi trang (PLAN mục 15.10, TrangThaiTai).
 * Hiện trong lúc router còn đang tải trang mới (mã của trang lazy, loader).
 */
export function RouteProgressBar() {
  const navigation = useNavigation();
  if (navigation.state === 'idle') return null;

  return <RouteProgressTrack className="fixed inset-x-0 top-0 z-50" />;
}
