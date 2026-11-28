import { describe, expect, test } from 'vitest';
import { matchesSearch, normalizeSearchText } from './search-text';

describe('normalizeSearchText', () => {
  test('drops Vietnamese diacritics, including đ, and lowercases', () => {
    expect(normalizeSearchText('Đậu phụ sốt cà chua')).toBe('dau phu sot ca chua');
    expect(normalizeSearchText('CƠM CHÁY')).toBe('com chay');
  });

  test('trims and collapses spaces', () => {
    expect(normalizeSearchText('  gà   rang  ')).toBe('ga rang');
  });
});

describe('matchesSearch', () => {
  test('finds a dish typed without accents or in another case', () => {
    expect(matchesSearch('Gà rang gừng', 'ga rang')).toBe(true);
    expect(matchesSearch('Gà rang gừng', 'GỪNG')).toBe(true);
    expect(matchesSearch('Đậu phụ rán', 'dau')).toBe(true);
  });

  test('does not match an unrelated dish', () => {
    expect(matchesSearch('Cá kho riềng', 'gà')).toBe(false);
  });

  test('an empty or blank query matches everything', () => {
    expect(matchesSearch('Nem rán', '')).toBe(true);
    expect(matchesSearch('Nem rán', '   ')).toBe(true);
  });
});
