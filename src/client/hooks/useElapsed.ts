import { useEffect, useState } from 'react';

/** Trả về true sau khi đã chờ đủ `delayMs` kể từ lúc component hiện ra. */
export function useElapsed(delayMs: number): boolean {
  const [hasElapsed, setHasElapsed] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setHasElapsed(true), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [delayMs]);

  return hasElapsed;
}
