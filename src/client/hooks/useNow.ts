import { useEffect, useState } from 'react';

/** Giờ hiện tại, cập nhật mỗi `intervalMs` (đồng hồ đếm ngược, đổi ngày lúc nửa đêm). */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(intervalId);
  }, [intervalMs]);

  return now;
}
