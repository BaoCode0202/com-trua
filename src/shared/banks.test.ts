import { describe, expect, test } from 'vitest';
import { bankShortName, findBankByBin } from './banks';

describe('bank names', () => {
  test('finds a bank by BIN and falls back to the BIN for unknown ones', () => {
    expect(findBankByBin('970436')?.shortName).toBe('Vietcombank');
    expect(bankShortName('970422')).toBe('MBBank');
    expect(bankShortName('999999')).toBe('999999');
  });
});
