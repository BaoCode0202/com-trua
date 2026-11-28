import { describe, expect, test } from 'vitest';
import { shouldReloadAfterChunkError } from './chunk-reload';

const NOW = Date.parse('2026-11-28T06:00:00Z');
const SECOND_MS = 1000;

describe('shouldReloadAfterChunkError', () => {
  test('reloads when the page has not reloaded for this reason before', () => {
    expect(shouldReloadAfterChunkError(null, NOW)).toBe(true);
  });

  test('does not reload again right after a reload, to avoid a reload loop', () => {
    expect(shouldReloadAfterChunkError(NOW - 5 * SECOND_MS, NOW)).toBe(false);
  });

  test('reloads again once the previous attempt is old enough', () => {
    expect(shouldReloadAfterChunkError(NOW - 31 * SECOND_MS, NOW)).toBe(true);
  });

  test('treats a stored time in the future as untrustworthy and does not reload', () => {
    expect(shouldReloadAfterChunkError(NOW + 60 * SECOND_MS, NOW)).toBe(false);
  });
});
