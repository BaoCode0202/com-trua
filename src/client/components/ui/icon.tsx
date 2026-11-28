import { cn } from '@client/lib/utils';

// Nét vẽ icon lấy từ mockup (ThongBao, NinhBinh, ThanhCong), khung 24×24, nét tròn.
const ICON_PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  checkCircle: 'M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  clock: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2',
  alert: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 8v5M12 16h.01',
  xCircle: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M15 9l-6 6M9 9l6 6',
  wifiOff:
    'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.4-1.7M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 10.7 5M12 20h.01',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  bowl: 'M3 11h18a9 9 0 0 1-18 0ZM7 11c.5-2.5 2.6-4 5-4s4.5 1.5 5 4',
  bowlSad: 'M3 11h18a9 9 0 0 1-18 0ZM9.5 15.5c1.4-1 3.6-1 5 0M9 13.2h.01M15 13.2h.01',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  close: 'M6 6l12 12M18 6L6 18',
  arrowRight: 'M5 12h14M12 5l7 7-7 7',
  star: 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9Z',
} as const;

export type IconName = keyof typeof ICON_PATHS;

interface IconProps {
  name: IconName;
  /** Độ dày nét; mockup dùng 2.4 cho icon thường, 2.6 cho dấu cộng trừ và dấu đóng. */
  strokeWidth?: number;
  className?: string;
}

/** Icon trang trí, luôn `aria-hidden`: nút chỉ có icon phải tự mang `aria-label`. */
export function Icon({ name, strokeWidth = 2.4, className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('block size-5 flex-none', className)}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
