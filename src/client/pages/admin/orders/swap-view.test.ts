import { describe, expect, test } from 'vitest';
import type { AdminDish, AdminMenuItem } from '@client/lib/admin/menu-data';
import {
  canSwapOrder,
  catalogTargets,
  menuTargets,
  portionsLeftLabel,
  swapBody,
  swapLineLabel,
  swapSummary,
} from './swap-view';

function item(overrides: Partial<AdminMenuItem>): AdminMenuItem {
  return {
    id: 2001,
    dishId: 1,
    name: 'Thịt rang cháy cạnh',
    tag: null,
    price: 40000,
    quota: null,
    taken: 0,
    isAvailable: true,
    sort: 1,
    hasOrders: false,
    isSwapOnly: false,
    ...overrides,
  };
}

const LINE = { id: 9, menuItemId: 2002, dishName: 'Cá kho riềng', qty: 2, swappedFrom: null };

describe('swap rules', () => {
  test('only live orders whose rice has not arrived can be swapped', () => {
    const menu = { deliveredAt: null };
    expect(canSwapOrder({ status: 'paid' }, menu)).toBe(true);
    expect(canSwapOrder({ status: 'pending_payment' }, menu)).toBe(true);
    expect(canSwapOrder({ status: 'cancelled' }, menu)).toBe(false);
    expect(canSwapOrder({ status: 'paid' }, { deliveredAt: '2026-11-30T04:50:00Z' })).toBe(false);
    expect(canSwapOrder({ status: 'paid' }, null)).toBe(false);
  });

  test('line labels show the original dish of a swapped line', () => {
    expect(swapLineLabel(LINE)).toBe('Cá kho riềng ×2');
    expect(swapLineLabel({ ...LINE, swappedFrom: 'Nem rán' })).toBe(
      'Cá kho riềng ×2 (đổi từ Nem rán)',
    );
  });

  test('portions left: unlimited, some left, sold out, switched off', () => {
    expect(portionsLeftLabel(item({ quota: null }))).toBe('không giới hạn');
    expect(portionsLeftLabel(item({ quota: 5, taken: 2 }))).toBe('còn 3 suất');
    expect(portionsLeftLabel(item({ quota: 5, taken: 5 }))).toBe('hết');
    expect(portionsLeftLabel(item({ quota: 5, taken: 7 }))).toBe('hết');
    expect(portionsLeftLabel(item({ quota: null, isAvailable: false }))).toBe(
      'không giới hạn · đang tắt',
    );
  });
});

describe('swap targets', () => {
  const items = [
    item({ id: 2001, dishId: 1 }),
    item({ id: 2002, dishId: 2, name: 'Cá kho riềng' }),
  ];
  const dishes: AdminDish[] = [
    { id: 1, name: 'Thịt rang cháy cạnh', defaultPrice: 40000, tag: null },
    { id: 2, name: 'Cá kho riềng', defaultPrice: 45000, tag: null },
    { id: 7, name: 'Trứng đúc thịt', defaultPrice: 35000, tag: null },
  ];

  test('menu targets skip the dish being swapped; catalog skips dishes already on the menu', () => {
    expect(menuTargets(items, LINE).map((target) => target.id)).toEqual([2001]);
    expect(catalogTargets(dishes, items).map((dish) => dish.name)).toEqual(['Trứng đúc thịt']);
  });
});

describe('swap summary and body', () => {
  test('summary keeps the order total', () => {
    expect(
      swapSummary(LINE, 2, { kind: 'menu', menuItemId: 2003, name: 'Gà rang gừng' }, 147000),
    ).toBe('Cá kho riềng ×2 → Gà rang gừng ×2 · Tiền đơn giữ nguyên 147.000đ');
    expect(swapSummary(LINE, 1, null, 147000)).toBe(
      'Cá kho riềng ×1 → … · Tiền đơn giữ nguyên 147.000đ',
    );
  });

  test('body sends exactly one target and drops a blank note', () => {
    expect(
      swapBody(LINE, 1, { kind: 'menu', menuItemId: 2003, name: 'Gà' }, ' Quán báo hết món '),
    ).toEqual({ orderItemId: 9, qty: 1, toMenuItemId: 2003, note: 'Quán báo hết món' });
    expect(swapBody(LINE, 2, { kind: 'dish', dishId: 7, name: 'Trứng' }, '  ')).toEqual({
      orderItemId: 9,
      qty: 2,
      toDishId: 7,
    });
  });
});
