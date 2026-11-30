import { describe, expect, test } from 'vitest';
import { transferContent } from './transfer-content';

describe('transferContent', () => {
  test('puts the SEVQR keyword first for VietinBank, or SePay never hears about the transfer', () => {
    expect(transferContent('CMA7K2Q9', '970415')).toBe('SEVQR CMA7K2Q9');
  });

  test('is just the order code for other banks', () => {
    expect(transferContent('CMA7K2Q9', '970422')).toBe('CMA7K2Q9');
    expect(transferContent('CMA7K2Q9', '970436')).toBe('CMA7K2Q9');
  });
});
