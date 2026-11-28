import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { homeMenuKeys } from '@client/hooks/useHomeMenu';

/** Đồng hồ đếm ngược hiện giờ:phút, nên cập nhật mỗi 15 giây là đủ. */
const TICK_MS = 15 * 1000;
/** setTimeout chỉ nhận tối đa ~24,8 ngày; xa hơn thì để nhịp 15 giây lo. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;
/**
 * Trình duyệt có thể gọi setTimeout sớm hơn hẹn một chút; chờ dư chừng này để lúc chạy chắc
 * chắn đã qua giờ chốt (không thì trang vẫn "đang mở" thêm một nhịp 15 giây).
 */
const DEADLINE_MARGIN_MS = 100;

/**
 * Giờ hiện tại cho trang chủ: cập nhật mỗi 15 giây, và đúng lúc tới `deadline` (giờ chốt) để
 * trang chuyển sang "Đã chốt mâm" ngay, không chờ nhịp kế tiếp. Tới giờ chốt cũng tải lại menu:
 * menu ngày mai publish sẵn thì hiện luôn, không đợi lần tải 30 giây.
 */
export function useHomeClock(deadline: string | null): Date {
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!deadline) return;
    const waitMs = Date.parse(deadline) - Date.now() + DEADLINE_MARGIN_MS;
    if (!(waitMs > 0) || waitMs > MAX_TIMEOUT_MS) return;
    const timeoutId = window.setTimeout(() => {
      setNow(new Date());
      void queryClient.invalidateQueries({ queryKey: homeMenuKeys.all });
    }, waitMs);
    return () => window.clearTimeout(timeoutId);
  }, [deadline, queryClient]);

  return now;
}
