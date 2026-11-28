import { describe, expect, test } from 'vitest';
import {
  isSoldOut,
  menuStatusLabel,
  menuSummaryLabel,
  resolveMenuDate,
  takenLabel,
} from './menu-view';

const TODAY = '2026-11-30';
const CLOSES_AT = '2026-11-30T03:00:00Z'; // 10:00 giờ Việt Nam
const NOW = new Date('2026-11-30T01:36:00Z'); // 08:36 giờ Việt Nam

describe('resolveMenuDate', () => {
  test('uses a valid ?date value', () => {
    expect(resolveMenuDate('2026-12-02', TODAY)).toBe('2026-12-02');
  });

  test('falls back to today when the value is missing or invalid', () => {
    expect(resolveMenuDate(null, TODAY)).toBe(TODAY);
    expect(resolveMenuDate('', TODAY)).toBe(TODAY);
    expect(resolveMenuDate('2026-02-30', TODAY)).toBe(TODAY);
    expect(resolveMenuDate('30/11/2026', TODAY)).toBe(TODAY);
  });
});

describe('menuStatusLabel', () => {
  test('names each phase as in the AdminMenu mockup', () => {
    expect(menuStatusLabel('none', null, NOW)).toBe('Chưa có menu');
    expect(menuStatusLabel('draft', CLOSES_AT, NOW)).toBe('Nháp · chưa ai thấy');
    expect(menuStatusLabel('open', CLOSES_AT, NOW)).toBe('Đang mở · chốt 10:00 · còn 01:24');
    expect(menuStatusLabel('closed', CLOSES_AT, NOW)).toBe('Đã chốt lúc 10:00');
  });
});

describe('isSoldOut', () => {
  test('is true only when a quota is set and reached', () => {
    expect(isSoldOut({ quota: 6, taken: 6 })).toBe(true);
    expect(isSoldOut({ quota: 6, taken: 3 })).toBe(false);
    expect(isSoldOut({ quota: null, taken: 40 })).toBe(false);
    expect(isSoldOut({ quota: 0, taken: 0 })).toBe(true);
  });
});

describe('takenLabel', () => {
  test('shows taken over quota, or taken alone when unlimited', () => {
    expect(takenLabel({ quota: 6, taken: 3 }, false)).toBe('3 / 6');
    expect(takenLabel({ quota: null, taken: 4 }, false)).toBe('4');
  });

  test('shows a dash while the menu is a draft', () => {
    expect(takenLabel({ quota: 6, taken: 0 }, true)).toBe('—');
  });
});

describe('menuSummaryLabel', () => {
  test('counts dishes and portions taken', () => {
    expect(menuSummaryLabel([{ taken: 4 }, { taken: 3 }, { taken: 0 }], false)).toBe(
      '· 3 món · đã giữ 7 suất',
    );
  });

  test('a draft only counts dishes', () => {
    expect(menuSummaryLabel([{ taken: 0 }, { taken: 0 }], true)).toBe('· 2 món');
  });
});
