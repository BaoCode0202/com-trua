/** Còn phải chờ bao nhiêu mili giây nữa để đủ `targetMs`, khi đã trôi qua `elapsedMs`. */
export function remainingDelayMs(targetMs: number, elapsedMs: number): number {
  return Math.max(0, targetMs - elapsedMs);
}
