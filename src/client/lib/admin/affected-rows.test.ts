import { describe, expect, test } from 'vitest';
import { ApiError } from '@client/lib/api';
import { requireAffectedRows } from './affected-rows';

describe('requireAffectedRows', () => {
  test('passes when the write touched at least one row', () => {
    expect(() => requireAffectedRows([{ id: 1 }])).not.toThrow();
  });

  test('throws NOT_FOUND when the write matched nothing', () => {
    for (const rows of [[], null]) {
      let thrown: unknown;
      try {
        requireAffectedRows(rows);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ApiError);
      expect((thrown as ApiError).code).toBe('NOT_FOUND');
    }
  });
});
