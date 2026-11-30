import { describe, expect, test } from 'vitest';
import {
  portionsByMenuItem,
  swapDetail,
  swapOrigin,
  toOrderLine,
  toOrderLines,
  type OrderLineRow,
} from './order-line';

describe('order lines', () => {
  test('maps a Supabase row', () => {
    expect(
      toOrderLine({
        id: 7,
        menu_item_id: 2003,
        dish_name: 'Gà rang gừng',
        qty: 2,
        unit_price: 45000,
        swapped_from: 'Cá kho riềng',
        swap_note: 'Quán báo hết món',
      }),
    ).toEqual({
      id: 7,
      menuItemId: 2003,
      dishName: 'Gà rang gừng',
      qty: 2,
      unitPrice: 45000,
      swappedFrom: 'Cá kho riềng',
      swapNote: 'Quán báo hết món',
    });
  });

  test('describes a swapped line, with or without a note', () => {
    expect(swapDetail({ swappedFrom: 'Cá kho riềng', swapNote: 'Quán báo hết món' })).toBe(
      'đổi từ Cá kho riềng · Quán báo hết món',
    );
    expect(swapDetail({ swappedFrom: 'Cá kho riềng', swapNote: '  ' })).toBe('đổi từ Cá kho riềng');
    expect(swapDetail({ swappedFrom: null, swapNote: 'x' })).toBeNull();
    expect(swapOrigin({ swappedFrom: 'Cá kho riềng', swapNote: 'Quán báo hết món' })).toBe(
      'từ Cá kho riềng · Quán báo hết món',
    );
    expect(swapOrigin({ swappedFrom: null, swapNote: null })).toBeNull();
  });

  test('orders lines by id so a line added by a swap comes last', () => {
    const row = (id: number): OrderLineRow => ({
      id,
      menu_item_id: 2000 + id,
      dish_name: `Món ${id}`,
      qty: 1,
      unit_price: 40000,
      swapped_from: null,
      swap_note: null,
    });
    expect(toOrderLines([row(12), row(3), row(7)]).map((line) => line.id)).toEqual([3, 7, 12]);
  });

  test('sums portions of lines that share a dish (different prices after a swap)', () => {
    expect(
      portionsByMenuItem([
        { menuItemId: 2003, dishName: 'Gà rang gừng', qty: 1 },
        { menuItemId: 2001, dishName: 'Thịt rang cháy cạnh', qty: 1 },
        { menuItemId: 2003, dishName: 'Gà rang gừng', qty: 2 },
      ]),
    ).toEqual([
      { menuItemId: 2003, dishName: 'Gà rang gừng', qty: 3 },
      { menuItemId: 2001, dishName: 'Thịt rang cháy cạnh', qty: 1 },
    ]);
  });
});
