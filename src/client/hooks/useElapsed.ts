import { useEffect, useState } from 'react';
import { remainingDelayMs } from '@client/lib/timing';

/**
 * Mốc bắt đầu đếm:
 * - `mount`: từ lúc component hiện ra.
 * - `page-load`: từ lúc trình duyệt bắt đầu tải trang. Dùng cho màn chờ lúc mở app, vì bản tĩnh
 *   trong index.html đã hiện từ trước khi React chạy.
 */
export type ElapsedOrigin = 'mount' | 'page-load';

/** Trả về true sau khi đã đủ `delayMs` kể từ mốc `origin`. */
export function useElapsed(delayMs: number, origin: ElapsedOrigin = 'mount'): boolean {
  const [hasElapsed, setHasElapsed] = useState(false);

  useEffect(() => {
    const waitMs = origin === 'page-load' ? remainingDelayMs(delayMs, performance.now()) : delayMs;
    const timeoutId = window.setTimeout(() => setHasElapsed(true), waitMs);
    return () => window.clearTimeout(timeoutId);
  }, [delayMs, origin]);

  return hasElapsed;
}
