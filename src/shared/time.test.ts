import { describe, expect, test } from 'vitest';
import {
  addDays,
  formatVnClock,
  formatVnDateTime,
  formatVnDayLabel,
  formatVnShortDate,
  isDateString,
  vnDateOf,
} from './time';

describe('formatVnDateTime', () => {
  test('writes Vietnam time the way SePay does, crossing midnight correctly', () => {
    expect(formatVnDateTime(new Date('2026-11-30T01:05:09Z'))).toBe('2026-11-30 08:05:09');
    expect(formatVnDateTime(new Date('2026-11-30T17:00:00Z'))).toBe('2026-12-01 00:00:00');
  });
});

describe('vnDateOf (ngày theo giờ Việt Nam)', () => {
  test('uses the Vietnam calendar day, not the UTC one', () => {
    // 17:30 UTC ngày 27 là 00:30 sáng ngày 28 ở Việt Nam.
    expect(vnDateOf(new Date('2026-11-27T17:30:00Z'))).toBe('2026-11-28');
    expect(vnDateOf(new Date('2026-11-27T16:59:00Z'))).toBe('2026-11-27');
  });
});

describe('addDays', () => {
  test('moves across month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });
});

describe('isDateString', () => {
  test('accepts only real YYYY-MM-DD dates', () => {
    expect(isDateString('2026-11-30')).toBe(true);
    expect(isDateString('2026-02-30')).toBe(false);
    expect(isDateString('30/11/2026')).toBe(false);
    expect(isDateString('')).toBe(false);
  });
});

describe('formatVnDayLabel', () => {
  test('names the weekday the Northern way, as in the mockups', () => {
    expect(formatVnDayLabel('2026-11-30')).toBe('thứ Hai 30/11');
    expect(formatVnDayLabel('2026-11-28')).toBe('thứ Bảy 28/11');
    expect(formatVnDayLabel('2026-11-29')).toBe('Chủ nhật 29/11');
  });
});

describe('formatVnShortDate', () => {
  test('shows day/month only', () => {
    expect(formatVnShortDate('2026-01-05')).toBe('05/01');
  });
});

describe('formatVnClock', () => {
  test('shows the Vietnam wall-clock time of an instant', () => {
    expect(formatVnClock('2026-11-30T03:00:00Z')).toBe('10:00');
    expect(formatVnClock(new Date('2026-11-30T05:05:00Z'))).toBe('12:05');
  });
});
