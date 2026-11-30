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
  qr: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h3v3h-3ZM21 14v.01M14 21h.01M17 21h4v-4',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  copy: 'M11 9h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2ZM5 15V5a2 2 0 0 1 2-2h10',
  // Trang admin (AdminMenu, AdminCaiDat)
  chevronLeft: 'M15 18l-6-6 6-6',
  chevronRight: 'M9 18l6-6-6-6',
  arrowLeft: 'M19 12H5M12 19l-7-7 7-7',
  tray: 'M3 11h18a9 9 0 0 1-18 0Z',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  pencil: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16ZM13.5 6.5l4 4',
  archive: 'M3 4h18v5H3ZM5 9v11h14V9M10 13h4',
  // Đơn của tôi (DonCuaToi): ngân hàng ở "Tài khoản nhận hoàn". Phiếu đơn lấy từ mục "Đơn hàng"
  // của AdminDonHang, dùng cả ở header mobile.
  bank: 'M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  // Menu tài khoản: quyền riêng tư (khiên), đăng xuất (cửa và mũi tên ra).
  shield: 'M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6Z',
  signOut: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  receipt:
    'M5 2v20l2.3-1.5L9.7 22l2.3-1.5 2.3 1.5 2.4-1.5L19 22V2l-2.3 1.5L14.3 2 12 3.5 9.7 2 7.3 3.5Z',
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
