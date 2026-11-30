import { describe, expect, test } from 'vitest';
import { shouldEnableDevtoolsGuard } from './devtools-guard';

const ALL = { isProduction: true, bypassMd5: 'b'.repeat(32), hasFinePointer: true };

describe('shouldEnableDevtoolsGuard', () => {
  test('turns on only for a production build with a bypass key, on a desktop', () => {
    expect(shouldEnableDevtoolsGuard(ALL)).toBe(true);
  });

  test.each([
    ['in development', { ...ALL, isProduction: false }],
    ['before the bypass key is set (would lock the owner out)', { ...ALL, bypassMd5: undefined }],
    ['with a blank bypass key', { ...ALL, bypassMd5: '  ' }],
    ['on phones, where detection gives false alarms', { ...ALL, hasFinePointer: false }],
  ])('stays off %s', (_label, conditions) => {
    expect(shouldEnableDevtoolsGuard(conditions)).toBe(false);
  });
});
