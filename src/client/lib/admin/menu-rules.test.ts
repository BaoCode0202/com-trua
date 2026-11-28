import { describe, expect, test } from 'vitest';
import {
  canEditMenuItems,
  isOnSale,
  PUBLISH_NOTHING_ON_SALE_REASON,
  PUBLISH_PAST_CUTOFF_REASON,
  publishBlockReason,
} from './menu-rules';

const NOW = new Date('2026-11-30T01:36:00Z'); // 08:36 giờ Việt Nam
const CLOSES_AT = '2026-11-30T03:00:00Z'; // 10:00 giờ Việt Nam
const ON_SALE = { isAvailable: true, quota: null, taken: 0 };

describe('isOnSale', () => {
  test('needs the dish switched on and portions left', () => {
    expect(isOnSale({ isAvailable: true, quota: null, taken: 9 })).toBe(true);
    expect(isOnSale({ isAvailable: true, quota: 6, taken: 5 })).toBe(true);
    expect(isOnSale({ isAvailable: true, quota: 6, taken: 6 })).toBe(false);
    expect(isOnSale({ isAvailable: false, quota: null, taken: 0 })).toBe(false);
  });
});

describe('publishBlockReason', () => {
  test('allows publishing a draft before the cutoff with a dish on sale', () => {
    expect(publishBlockReason(CLOSES_AT, [ON_SALE], NOW)).toBeNull();
  });

  test('blocks a draft once its cutoff has passed', () => {
    const atCutoff = new Date(CLOSES_AT);

    expect(publishBlockReason(CLOSES_AT, [ON_SALE], atCutoff)).toBe(PUBLISH_PAST_CUTOFF_REASON);
  });

  test('blocks a menu with no dish on sale', () => {
    const items = [
      { isAvailable: false, quota: null, taken: 0 },
      { isAvailable: true, quota: 0, taken: 0 },
    ];

    expect(publishBlockReason(CLOSES_AT, items, NOW)).toBe(PUBLISH_NOTHING_ON_SALE_REASON);
    expect(publishBlockReason(CLOSES_AT, [], NOW)).toBe(PUBLISH_NOTHING_ON_SALE_REASON);
  });

  test('reports the cutoff first when both apply', () => {
    expect(publishBlockReason(CLOSES_AT, [], new Date('2026-11-30T05:00:00Z'))).toBe(
      PUBLISH_PAST_CUTOFF_REASON,
    );
  });
});

describe('canEditMenuItems', () => {
  test('allows today and later while the menu is not closed', () => {
    expect(canEditMenuItems('2026-11-30', 'open', NOW)).toBe(true);
    expect(canEditMenuItems('2026-11-30', 'draft', NOW)).toBe(true);
    expect(canEditMenuItems('2026-12-01', null, NOW)).toBe(true);
  });

  test('is read-only once the menu is closed or the day has passed', () => {
    expect(canEditMenuItems('2026-11-30', 'closed', NOW)).toBe(false);
    expect(canEditMenuItems('2026-11-29', 'draft', NOW)).toBe(false);
  });
});
