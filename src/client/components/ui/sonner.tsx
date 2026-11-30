import { useEffect, type CSSProperties } from 'react';
import { Toaster as Sonner } from 'sonner';
import { useMediaQuery } from '@client/hooks/useMediaQuery';
import { MAX_VISIBLE_TOASTS } from '@client/lib/toast-kinds';
import { markToasterReady } from '@client/lib/toaster-ready';

// Cùng ngưỡng với CSS của Sonner: từ 600px trở xuống toast trải hết bề ngang màn hình.
const DESKTOP_QUERY = '(min-width: 601px)';
const TOAST_GAP_PX = 14;
const DESKTOP_OFFSET_PX = 20;
const MOBILE_OFFSET_PX = 12;
// Rộng cỡ một cột toast trong mockup ThongBao.
const TOASTER_STYLE = { '--width': '372px' } as CSSProperties;
// Sonner không đặt bề rộng cho toast tự vẽ ở desktop: không có dòng này thì mỗi toast rộng một kiểu.
const TOAST_OPTIONS = { className: 'w-(--width)' };

/**
 * Nơi hiện toast (PLAN mục 15.9): góc trên phải ở desktop, trên giữa ở mobile, tối đa 3 cái.
 * Hình dáng toast nằm ở ToastCard; gọi `showToast` trong lib/toast để hiện.
 */
export function Toaster() {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  // Effect của component cha chạy sau effect của Sonner (con): lúc này sonner đã lắng nghe toast.
  useEffect(markToasterReady, []);

  return (
    <Sonner
      position={isDesktop ? 'top-right' : 'top-center'}
      visibleToasts={MAX_VISIBLE_TOASTS}
      expand
      gap={TOAST_GAP_PX}
      offset={DESKTOP_OFFSET_PX}
      mobileOffset={MOBILE_OFFSET_PX}
      containerAriaLabel="Thông báo"
      style={TOASTER_STYLE}
      toastOptions={TOAST_OPTIONS}
    />
  );
}
