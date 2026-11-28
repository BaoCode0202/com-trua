import { describe, expect, test } from 'vitest';
import type { PublicMenuItem } from '@client/lib/menu/home-menu';
import {
  cartTotals,
  lineQty,
  maxQtyForItem,
  reconcileCart,
  setLineQty,
  type CartLine,
} from './cart';

function item(overrides: Partial<PublicMenuItem>): PublicMenuItem {
  return {
    id: 1,
    name: 'Thịt rang cháy cạnh',
    tag: null,
    price: 40000,
    quota: null,
    taken: 0,
    isAvailable: true,
    ...overrides,
  };
}

const THIT: CartLine = { menuItemId: 1, name: 'Thịt rang cháy cạnh', price: 40000, qty: 1 };
const GA: CartLine = { menuItemId: 3, name: 'Gà rang gừng', price: 42000, qty: 2 };

describe('cartTotals', () => {
  test('adds up portions and money, plus one service fee for the order', () => {
    expect(cartTotals([THIT, GA], 2000)).toEqual({
      portionCount: 3,
      subtotal: 124000,
      serviceFee: 2000,
      total: 126000,
    });
  });

  test('charges no fee for an empty cart', () => {
    expect(cartTotals([], 2000)).toEqual({ portionCount: 0, subtotal: 0, serviceFee: 0, total: 0 });
  });
});

describe('setLineQty', () => {
  test('adds a new dish at the end without touching the old array', () => {
    const before = [THIT];

    const after = setLineQty(before, { id: 3, name: 'Gà rang gừng', price: 42000 }, 2);

    expect(after).toEqual([THIT, GA]);
    expect(before).toEqual([THIT]);
  });

  test('changes the quantity of a dish already in the cart', () => {
    expect(lineQty(setLineQty([THIT, GA], item({}), 4), 1)).toBe(4);
  });

  test('removes the dish at zero', () => {
    expect(setLineQty([THIT, GA], item({}), 0)).toEqual([GA]);
  });
});

describe('maxQtyForItem', () => {
  test('is limited by the portions allowed per order', () => {
    // Đã có 2 suất gà, tối đa 10 suất/đơn: món thịt chọn được tới 8.
    expect(maxQtyForItem([THIT, GA], item({}), 10)).toBe(8);
  });

  test('is limited by the portions left of the dish', () => {
    expect(maxQtyForItem([THIT], item({ quota: 5, taken: 3 }), 10)).toBe(2);
  });

  test('is zero for a sold-out or switched-off dish', () => {
    expect(maxQtyForItem([], item({ quota: 2, taken: 2 }), 10)).toBe(0);
    expect(maxQtyForItem([], item({ isAvailable: false }), 10)).toBe(0);
  });
});

describe('reconcileCart', () => {
  test('keeps the cart as it is when nothing changed', () => {
    const result = reconcileCart([THIT], [item({})], 10);

    expect(result.changed).toBe(false);
    expect(result.removed).toEqual([]);
  });

  test('drops dishes that sold out, were switched off or left the menu', () => {
    const result = reconcileCart(
      [THIT, GA, { ...THIT, menuItemId: 9, name: 'Nem rán' }],
      [item({ quota: 3, taken: 3 }), item({ id: 3, name: 'Gà rang gừng', isAvailable: false })],
      10,
    );

    expect(result.lines).toEqual([]);
    expect(result.removed.map((entry) => entry.name)).toEqual([
      'Thịt rang cháy cạnh',
      'Gà rang gừng',
      'Nem rán',
    ]);
    expect(result.changed).toBe(true);
  });

  test('lowers the quantity to the portions left', () => {
    const result = reconcileCart(
      [{ ...GA, qty: 3 }],
      [item({ id: 3, name: 'Gà rang gừng', price: 42000, quota: 4, taken: 2 })],
      10,
    );

    expect(result.lines).toEqual([{ ...GA, qty: 2 }]);
    expect(result.reduced).toEqual([{ name: 'Gà rang gừng', qty: 2 }]);
  });

  test('trims the dishes added last when the cart is over the per-order limit', () => {
    // Admin vừa hạ tối đa từ 10 xuống 2 suất/đơn: mâm 1 thịt + 2 gà còn 1 thịt + 1 gà.
    const result = reconcileCart(
      [THIT, GA],
      [item({}), item({ id: 3, name: 'Gà rang gừng', price: 42000 })],
      2,
    );

    expect(result.lines).toEqual([THIT, { ...GA, qty: 1 }]);
    expect(result.trimmedToLimit).toBe(true);
    expect(result.changed).toBe(true);
  });

  test('drops a whole dish when trimming to the limit needs it', () => {
    const result = reconcileCart(
      [{ ...THIT, qty: 2 }, GA],
      [item({}), item({ id: 3, name: 'Gà rang gừng', price: 42000 })],
      2,
    );

    expect(result.lines).toEqual([{ ...THIT, qty: 2 }]);
  });

  test('picks up a new price or name from the menu', () => {
    const result = reconcileCart([THIT], [item({ price: 45000 })], 10);

    expect(result.changed).toBe(true);
    expect(result.lines[0].price).toBe(45000);
  });
});
