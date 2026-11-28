import { describe, expect, test } from 'vitest';
import { formatThousands, formatVnd, parseVndInput } from './money';

describe('formatVnd', () => {
  test('groups thousands with dots and appends đ', () => {
    expect(formatVnd(40000)).toBe('40.000đ');
    expect(formatVnd(1234567)).toBe('1.234.567đ');
    expect(formatVnd(0)).toBe('0đ');
  });
});

describe('formatThousands', () => {
  test('groups thousands without the currency sign', () => {
    expect(formatThousands(45000)).toBe('45.000');
    expect(formatThousands(500)).toBe('500');
  });
});

describe('parseVndInput', () => {
  test.each([
    ['40.000', 40000],
    ['40000', 40000],
    [' 40.000đ ', 40000],
    ['40 000', 40000],
  ])('reads %j as %i', (input, expected) => {
    expect(parseVndInput(input)).toBe(expected);
  });

  test.each(['', '   ', 'abc', '4,5', '-1000', '40.000.000.000.000'])('rejects %j', (input) => {
    expect(parseVndInput(input)).toBeNull();
  });
});
