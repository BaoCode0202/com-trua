import { useElapsed, type ElapsedOrigin } from '@client/hooks/useElapsed';
import { LoadingScreenView, type LoadingVariant } from './LoadingScreenView';

/** Chờ quá lâu thì hiện nút "Tải lại" (PLAN mục 15.10). */
const SLOW_AFTER_MS = 8000;

interface LoadingScreenProps {
  variant: LoadingVariant;
  /** Mốc tính 8 giây: lúc màn này hiện ra, hay lúc trang bắt đầu tải (màn chờ mở app). */
  timeOrigin?: ElapsedOrigin;
}

function reloadPage(): void {
  window.location.reload();
}

/** Màn chờ toàn trang, tự hiện nút "Tải lại" khi chờ quá 8 giây. */
export function LoadingScreen({ variant, timeOrigin = 'mount' }: LoadingScreenProps) {
  const isSlow = useElapsed(SLOW_AFTER_MS, timeOrigin);

  return <LoadingScreenView variant={variant} showReload={isSlow} onReload={reloadPage} />;
}
