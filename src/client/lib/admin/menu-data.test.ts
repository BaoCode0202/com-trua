import { describe, expect, test } from 'vitest';
import {
  countCopyableItems,
  itemsToCopy,
  monthStartIso,
  nextSortValue,
  toAdminDish,
  toAdminMenuItem,
} from './menu-data';

describe('toAdminMenuItem', () => {
  test('maps a database row and marks whether someone ordered it', () => {
    // Arrange
    const row = {
      id: 12,
      dish_id: 3,
      price: 45000,
      quota: 6,
      taken: 2,
      is_available: true,
      sort: 2,
      added_by_swap: false,
      dishes: { name: 'Cá kho riềng', tag: null },
    };

    // Act
    const item = toAdminMenuItem(row, new Set([12]));

    // Assert
    expect(item).toEqual({
      id: 12,
      dishId: 3,
      name: 'Cá kho riềng',
      tag: null,
      price: 45000,
      quota: 6,
      taken: 2,
      isAvailable: true,
      sort: 2,
      hasOrders: true,
      isSwapOnly: false,
    });
  });

  test('a dish with no order yet can be removed from the menu', () => {
    const row = {
      id: 13,
      dish_id: 4,
      price: 40000,
      quota: null,
      taken: 0,
      is_available: false,
      sort: 3,
      added_by_swap: false,
      dishes: { name: 'Nem rán', tag: 'Giòn' },
    };

    expect(toAdminMenuItem(row, new Set()).hasOrders).toBe(false);
  });
});

describe('itemsToCopy', () => {
  test('copies dish, price, quota and on/off of the previous menu, skipping archived and swap-only dishes', () => {
    // Arrange
    const previous = [
      {
        dish_id: 1,
        price: 40000,
        quota: null,
        is_available: true,
        sort: 1,
        added_by_swap: false,
        dishes: { is_archived: false },
      },
      {
        dish_id: 2,
        price: 45000,
        quota: 6,
        is_available: false,
        sort: 2,
        added_by_swap: false,
        dishes: { is_archived: false },
      },
      {
        dish_id: 3,
        price: 60000,
        quota: 4,
        is_available: true,
        sort: 3,
        added_by_swap: false,
        dishes: { is_archived: true },
      },
      // Món chỉ để đổi món (migration 016): không chép sang ngày khác.
      {
        dish_id: 4,
        price: 35000,
        quota: null,
        is_available: false,
        sort: 4,
        added_by_swap: true,
        dishes: { is_archived: false },
      },
    ];

    // Act
    const rows = itemsToCopy(previous, 99);

    // Assert
    expect(rows).toEqual([
      { menu_id: 99, dish_id: 1, price: 40000, quota: null, is_available: true, sort: 1 },
      { menu_id: 99, dish_id: 2, price: 45000, quota: 6, is_available: false, sort: 2 },
    ]);
  });
});

describe('countCopyableItems', () => {
  test('does not count archived or swap-only dishes', () => {
    const rows = [
      { added_by_swap: false, dishes: { is_archived: false } },
      { added_by_swap: false, dishes: { is_archived: true } },
      { added_by_swap: false, dishes: { is_archived: false } },
      { added_by_swap: false, dishes: null },
      { added_by_swap: true, dishes: { is_archived: false } },
    ];

    expect(countCopyableItems(rows)).toBe(2);
  });

  test('is 0 when every dish of the menu is archived', () => {
    expect(countCopyableItems([{ added_by_swap: false, dishes: { is_archived: true } }])).toBe(0);
    expect(countCopyableItems([])).toBe(0);
  });
});

describe('toAdminDish', () => {
  test('maps a dishes row', () => {
    expect(toAdminDish({ id: 4, name: 'Nem rán', default_price: 40000, tag: 'Giòn' })).toEqual({
      id: 4,
      name: 'Nem rán',
      defaultPrice: 40000,
      tag: 'Giòn',
    });
  });
});

describe('nextSortValue', () => {
  test('puts a newly added dish at the end of the menu', () => {
    expect(nextSortValue([{ sort: 1 }, { sort: 7 }, { sort: 3 }])).toBe(8);
    expect(nextSortValue([])).toBe(1);
  });
});

describe('monthStartIso', () => {
  test('is midnight of the first day of the current month in Vietnam', () => {
    // 30/11 lúc 23:30 giờ VN vẫn là tháng 11.
    expect(monthStartIso(new Date('2026-11-30T16:30:00Z'))).toBe('2026-11-01T00:00:00+07:00');
    // 1/12 lúc 00:30 giờ VN (còn là 30/11 theo UTC) đã sang tháng 12.
    expect(monthStartIso(new Date('2026-11-30T17:30:00Z'))).toBe('2026-12-01T00:00:00+07:00');
  });
});
