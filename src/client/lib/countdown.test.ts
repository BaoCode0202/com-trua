import { describe, expect, test } from 'vitest';
import { formatCountdown, formatRemaining, minutesLeft } from './countdown';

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

describe('formatCountdown', () => {
  const DEADLINE = '2026-11-30T02:00:00Z';

  test('shows minutes and seconds left', () => {
    expect(formatCountdown(DEADLINE, new Date('2026-11-30T01:45:55Z'))).toBe('14:05');
  });

  test('rounds a part-second up and stops at 00:00', () => {
    expect(formatCountdown(DEADLINE, new Date('2026-11-30T01:59:59.500Z'))).toBe('00:01');
    expect(formatCountdown(DEADLINE, new Date('2026-11-30T02:00:00Z'))).toBe('00:00');
    expect(formatCountdown(DEADLINE, new Date('2026-11-30T02:05:00Z'))).toBe('00:00');
  });

  test('adds hours when an hour or more is left', () => {
    expect(formatCountdown(DEADLINE, new Date('2026-11-30T00:57:55Z'))).toBe('1:02:05');
  });
});

describe('minutesLeft', () => {
  test('rounds up to whole minutes and never goes below zero', () => {
    const deadline = new Date('2026-11-30T03:00:00Z');

    expect(minutesLeft(deadline, new Date('2026-11-30T02:45:00Z'))).toBe(15);
    expect(minutesLeft(deadline, new Date('2026-11-30T02:45:30Z'))).toBe(15);
    expect(minutesLeft(deadline, new Date('2026-11-30T03:00:01Z'))).toBe(0);
  });
});
