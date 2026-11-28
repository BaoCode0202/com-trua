import { describe, expect, test } from 'vitest';
import { createJSONStorage, type StateStorage } from 'zustand/middleware';
import {
  CART_STORAGE_KEY,
  createCartStore,
  restoreCart,
  type CartData,
  type CartState,
} from './cart-store';

const THIT = { id: 1, name: 'Thịt rang cháy cạnh', price: 40000 };
const GA = { id: 3, name: 'Gà rang gừng', price: 42000 };
const UUID = /^[0-9a-f-]{36}$/;

function memoryStorage(initial: Record<string, string> = {}): StateStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (name) => data[name] ?? null,
    setItem: (name, value) => {
      data[name] = value;
    },
    removeItem: (name) => {
      delete data[name];
    },
  };
}

function storeWith(raw: Record<string, string> = {}) {
  const storage = memoryStorage(raw);
  const store = createCartStore(createJSONStorage<CartData>(() => storage));
  return { store, storage };
}

describe('cart store', () => {
  test('adds dishes for a menu and saves them to storage', () => {
    // Arrange
    const { store, storage } = storeWith();

    // Act
    store.getState().setQty(5, THIT, 2);
    store.getState().setQty(5, GA, 1);

    // Assert
    expect(store.getState().menuId).toBe(5);
    expect(store.getState().lines.map((line) => [line.menuItemId, line.qty])).toEqual([
      [1, 2],
      [3, 1],
    ]);
    expect(JSON.parse(storage.data[CART_STORAGE_KEY]).state.lines).toHaveLength(2);
  });

  test('starts a fresh cart when a dish of another menu is added', () => {
    const { store } = storeWith();
    store.getState().setQty(5, THIT, 2);
    const oldKey = store.getState().idempotencyKey;

    store.getState().setQty(6, GA, 1);

    expect(store.getState().menuId).toBe(6);
    expect(store.getState().lines.map((line) => line.menuItemId)).toEqual([3]);
    expect(store.getState().idempotencyKey).not.toBe(oldKey);
  });

  test('keeps the idempotency key while the same cart is retried', () => {
    const { store } = storeWith();
    store.getState().setQty(5, THIT, 1);
    const key = store.getState().idempotencyKey;

    // Bấm lại, thử lại, tải lại trang: mâm không đổi thì key không đổi.
    store.getState().setCheckingOut(true);
    store.getState().setCheckingOut(false);

    expect(store.getState().idempotencyKey).toBe(key);
  });

  test.each([
    ['a dish is added', (s: CartState) => s.setQty(5, GA, 1)],
    ['a quantity changes', (s: CartState) => s.setQty(5, THIT, 3)],
    ['a dish is removed', (s: CartState) => s.removeLine(1)],
    ['the lines are replaced after a sold-out check', (s: CartState) => s.replaceLines([])],
    ['the note changes', (s: CartState) => s.setNote('đặt hộ Minh')],
  ])(
    'renews the idempotency key when %s, so a lost earlier order is never replayed',
    (_label, change) => {
      const { store } = storeWith();
      store.getState().setQty(5, THIT, 1);
      const key = store.getState().idempotencyKey;

      change(store.getState());

      expect(store.getState().idempotencyKey).not.toBe(key);
    },
  );

  test('empties the cart and renews the key after a successful order', () => {
    const { store } = storeWith();
    store.getState().setQty(5, THIT, 1);
    const key = store.getState().idempotencyKey;

    store.getState().completeOrder();
    expect(store.getState().lines).toEqual([]);
    expect(store.getState().note).toBe('');
    expect(store.getState().menuId).toBe(5);
    expect(store.getState().idempotencyKey).not.toBe(key);
    expect(store.getState().idempotencyKey).toMatch(UUID);
  });

  test('restores a saved cart after the trip to Google and back', () => {
    const saved: CartData = {
      menuId: 5,
      lines: [{ menuItemId: 1, name: 'Thịt rang cháy cạnh', price: 40000, qty: 2 }],
      note: 'đặt hộ Minh',
      idempotencyKey: '7b0c1b0e-3f5a-4a59-9a3c-2b6f1d3e4c5a',
    };
    const raw = { [CART_STORAGE_KEY]: JSON.stringify({ state: saved, version: 1 }) };

    const { store } = storeWith(raw);

    expect(store.getState()).toMatchObject(saved);
  });

  test('cuts a note longer than the API allows', () => {
    const { store } = storeWith();

    store.getState().setNote('a'.repeat(250));

    expect(store.getState().note).toHaveLength(200);
  });
});

describe('restoreCart', () => {
  test('starts empty when the saved cart is malformed', () => {
    const restored = restoreCart({ menuId: 'five', lines: 'nope' });

    expect(restored.menuId).toBeNull();
    expect(restored.lines).toEqual([]);
    expect(restored.idempotencyKey).toMatch(UUID);
  });

  test('rejects impossible quantities saved by hand', () => {
    const restored = restoreCart({
      menuId: 5,
      lines: [{ menuItemId: 1, name: 'x', price: 1, qty: 999 }],
      note: '',
      idempotencyKey: '7b0c1b0e-3f5a-4a59-9a3c-2b6f1d3e4c5a',
    });

    expect(restored.lines).toEqual([]);
  });
});
