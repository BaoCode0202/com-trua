import { describe, expect, test } from 'vitest';
import { formatRemaining } from './countdown';

const CLOSES_AT = '2026-11-30T03:00:00Z'; // 10:00 giờ Việt Nam

describe('formatRemaining', () => {
  test('shows hours and minutes left before the cutoff', () => {
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-30T01:36:00Z'))).toBe('01:24');
  });

  test('rounds a part-minute up so an open menu never shows 00:00', () => {
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-30T01:36:30Z'))).toBe('01:24');
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-30T02:59:30Z'))).toBe('00:01');
  });

  test('is 00:00 once the cutoff has passed', () => {
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-30T03:00:00Z'))).toBe('00:00');
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-30T04:00:00Z'))).toBe('00:00');
  });

  test('keeps counting hours past a day for a menu published ahead', () => {
    expect(formatRemaining(CLOSES_AT, new Date('2026-11-29T00:55:00Z'))).toBe('26:05');
  });

  test('accepts a Date as the cutoff', () => {
    expect(formatRemaining(new Date(CLOSES_AT), new Date('2026-11-30T02:00:00Z'))).toBe('01:00');
  });
});
