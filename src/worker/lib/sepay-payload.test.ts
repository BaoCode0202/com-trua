import { describe, expect, test } from 'vitest';
import { isValidVnDateTime } from './sepay-payload';

describe('isValidVnDateTime', () => {
  test.each(['2026-11-30 08:40:00', '2028-02-29 23:59:59', '2026-01-01 00:00:00'])(
    'accepts the real date-time %s',
    (value) => {
      expect(isValidVnDateTime(value)).toBe(true);
    },
  );

  test.each([
    '2026-13-45 99:99:99',
    '2026-02-30 10:00:00',
    '2027-02-29 10:00:00',
    '2026-11-30 24:00:00',
    '2026-11-30T08:40:00',
    '2026-11-30 08:40',
    '2026-11-30 08:40:00+07',
    '',
  ])('rejects %j', (value) => {
    expect(isValidVnDateTime(value)).toBe(false);
  });
});
