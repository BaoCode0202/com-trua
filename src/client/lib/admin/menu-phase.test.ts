import { describe, expect, test } from 'vitest';
import { canEditMenuDate, menuPhase } from './menu-phase';

const NOW = new Date('2026-11-30T02:00:00Z'); // 09:00 giờ Việt Nam
const BEFORE_CUTOFF = '2026-11-30T03:00:00Z'; // 10:00 giờ Việt Nam
const AFTER_CUTOFF = '2026-11-30T01:00:00Z';

describe('menuPhase', () => {
  test('is "none" when the day has no menu yet', () => {
    expect(menuPhase(null, NOW)).toBe('none');
  });

  test('is "draft" for an unpublished menu', () => {
    expect(menuPhase({ status: 'draft', closesAt: BEFORE_CUTOFF }, NOW)).toBe('draft');
  });

  test('is "open" for a published menu before its cutoff', () => {
    expect(menuPhase({ status: 'published', closesAt: BEFORE_CUTOFF }, NOW)).toBe('open');
  });

  test('is "closed" once the cutoff has passed, even before the cron marks it closed', () => {
    expect(menuPhase({ status: 'published', closesAt: AFTER_CUTOFF }, NOW)).toBe('closed');
  });

  test('is "closed" for a menu the cron already closed', () => {
    expect(menuPhase({ status: 'closed', closesAt: AFTER_CUTOFF }, NOW)).toBe('closed');
  });
});

describe('canEditMenuDate', () => {
  test('allows today and later dates, not past ones (giờ Việt Nam)', () => {
    expect(canEditMenuDate('2026-11-30', NOW)).toBe(true);
    expect(canEditMenuDate('2026-12-01', NOW)).toBe(true);
    expect(canEditMenuDate('2026-11-29', NOW)).toBe(false);
  });
});
