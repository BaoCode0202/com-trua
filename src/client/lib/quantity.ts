/** Số suất sau khi bấm cộng/trừ `delta`, luôn nằm trong đoạn [min, max]. */
export function stepQuantity(value: number, delta: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value + delta));
}
