import { describe, expect, test } from 'vitest';
import { remainingDelayMs } from './timing';

describe('remainingDelayMs', () => {
  test('returns the full delay when nothing has elapsed yet', () => {
    expect(remainingDelayMs(400, 0)).toBe(400);
  });

  test('returns what is left of the delay', () => {
    expect(remainingDelayMs(400, 150)).toBe(250);
  });

  test('returns zero exactly at the target', () => {
    expect(remainingDelayMs(400, 400)).toBe(0);
  });

  test('never goes negative when the target has already passed', () => {
    expect(remainingDelayMs(400, 2600)).toBe(0);
  });
});
