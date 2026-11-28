import { describe, expect, test } from 'vitest';
import { stepQuantity } from './quantity';

describe('stepQuantity', () => {
  test('adds one portion when there is room', () => {
    expect(stepQuantity(2, 1, 0, 10)).toBe(3);
  });

  test('removes one portion when above the minimum', () => {
    expect(stepQuantity(2, -1, 0, 10)).toBe(1);
  });

  test('stays at the maximum when adding beyond it', () => {
    expect(stepQuantity(10, 1, 0, 10)).toBe(10);
  });

  test('stays at the minimum when removing below it', () => {
    expect(stepQuantity(0, -1, 0, 10)).toBe(0);
  });

  test('pulls an out-of-range value back into range', () => {
    expect(stepQuantity(14, -1, 0, 10)).toBe(10);
  });
});
