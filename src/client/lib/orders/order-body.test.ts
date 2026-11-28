import { describe, expect, test } from 'vitest';
import { buildOrderBody, isDeadReplay } from './order-body';

const KEY = '7b0c1b0e-3f5a-4a59-9a3c-2b6f1d3e4c5a';
const LINES = [
  { menuItemId: 11, name: 'Thịt rang cháy cạnh', price: 40000, qty: 1 },
  { menuItemId: 13, name: 'Gà rang gừng', price: 42000, qty: 2 },
];

describe('buildOrderBody', () => {
  test('sends only dish ids and quantities, never prices or names', () => {
    expect(buildOrderBody({ lines: LINES, note: '', idempotencyKey: KEY }, 5)).toEqual({
      menuId: 5,
      items: [
        { menuItemId: 11, qty: 1 },
        { menuItemId: 13, qty: 2 },
      ],
      idempotencyKey: KEY,
    });
  });

  test('trims the note and leaves it out when blank', () => {
    expect(
      buildOrderBody({ lines: LINES, note: '  đặt hộ Minh ', idempotencyKey: KEY }, 5).note,
    ).toBe('đặt hộ Minh');
    expect(
      buildOrderBody({ lines: LINES, note: '   ', idempotencyKey: KEY }, 5),
    ).not.toHaveProperty('note');
  });
});

describe('isDeadReplay', () => {
  test.each([
    ['expired', true],
    ['cancelled', true],
    ['pending_payment', false],
    ['paid', false],
  ] as const)('treats a replayed %s order as dead: %s', (status, expected) => {
    expect(isDeadReplay(status)).toBe(expected);
  });
});
