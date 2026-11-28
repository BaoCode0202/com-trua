import { createStore, useStore } from 'zustand';
import { createJSONStorage, persist, type PersistStorage } from 'zustand/middleware';
import { MAX_NOTE_LENGTH, MAX_ORDER_LINES, MAX_QTY_PER_LINE } from '@shared/order-limits';
import type { PublicMenuItem } from '@client/lib/menu/home-menu';
import { setLineQty, type CartLine } from './cart';

// Giỏ "Mâm của bạn" lưu trong localStorage (PLAN mục 9 và 15.2): không mất khi trình duyệt rời
// sang Google để đăng nhập rồi quay lại. Giỏ gắn với một menu; menu đổi thì giỏ cũ bị xoá.

export const CART_STORAGE_KEY = 'com-trua:cart';
const CART_STORAGE_VERSION = 1;

export interface CartData {
  menuId: number | null;
  lines: CartLine[];
  note: string;
  /**
   * Dùng lại khi bấm lại hoặc thử lại với đúng mâm đó (PLAN mục 10); đổi khi mâm hay ghi chú đổi,
   * và sau khi đặt thành công.
   */
  idempotencyKey: string;
}

export interface CartState extends CartData {
  /**
   * Đang gửi đặt đơn (không lưu vào localStorage). Lúc này menu tải lại đã tính cả suất của chính
   * mình nên không được đối chiếu mâm, kẻo báo nhầm "hết suất".
   */
  isCheckingOut: boolean;
  setCheckingOut: (isCheckingOut: boolean) => void;
  /** Đơn cũ cùng key đã hết hạn hoặc bị hủy: lấy key mới để đặt lại đúng mâm này. */
  renewIdempotencyKey: () => void;
  setQty: (
    menuId: number,
    item: Pick<PublicMenuItem, 'id' | 'name' | 'price'>,
    qty: number,
  ) => void;
  removeLine: (menuItemId: number) => void;
  replaceLines: (lines: CartLine[]) => void;
  setNote: (note: string) => void;
  /** Bắt đầu giỏ mới cho một menu khác (hoặc không có menu). */
  resetForMenu: (menuId: number | null) => void;
  /** Đặt xong: xoá món và ghi chú, tạo idempotency key mới, giữ menu. */
  completeOrder: () => void;
}

function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

function emptyCart(menuId: number | null): CartData {
  return { menuId, lines: [], note: '', idempotencyKey: newIdempotencyKey() };
}

// localStorage là dữ liệu ngoài app (có thể bị sửa tay, hoặc của phiên bản cũ): kiểm tra trước khi
// dùng. Viết tay thay vì zod để trang chủ không phải tải thêm cả thư viện zod.
const MAX_DISH_NAME_LENGTH = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isIntegerIn(value: unknown, min: number, max: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
}

function isCartLine(value: unknown): value is CartLine {
  if (!isRecord(value)) return false;
  const { menuItemId, name, price, qty } = value;
  return (
    isIntegerIn(menuItemId, 1, Number.MAX_SAFE_INTEGER) &&
    typeof name === 'string' &&
    name.length <= MAX_DISH_NAME_LENGTH &&
    isIntegerIn(price, 0, Number.MAX_SAFE_INTEGER) &&
    isIntegerIn(qty, 1, MAX_QTY_PER_LINE)
  );
}

function isCartData(value: unknown): value is CartData {
  if (!isRecord(value)) return false;
  const { menuId, lines, note, idempotencyKey } = value;
  return (
    (menuId === null || isIntegerIn(menuId, 1, Number.MAX_SAFE_INTEGER)) &&
    Array.isArray(lines) &&
    lines.length <= MAX_ORDER_LINES &&
    lines.every(isCartLine) &&
    typeof note === 'string' &&
    note.length <= MAX_NOTE_LENGTH &&
    typeof idempotencyKey === 'string' &&
    UUID.test(idempotencyKey)
  );
}

/** Dữ liệu đọc từ localStorage hợp lệ thì dùng (chỉ lấy đúng các trường cần), không thì giỏ trống. */
export function restoreCart(persisted: unknown): CartData {
  if (!isCartData(persisted)) return emptyCart(null);
  return {
    menuId: persisted.menuId,
    lines: persisted.lines.map(({ menuItemId, name, price, qty }) => ({
      menuItemId,
      name,
      price,
      qty,
    })),
    note: persisted.note,
    idempotencyKey: persisted.idempotencyKey,
  };
}

export function createCartStore(storage: PersistStorage<CartData> | undefined) {
  return createStore<CartState>()(
    persist(
      (set) => ({
        ...emptyCart(null),
        isCheckingOut: false,
        // Mỗi lần nội dung mâm đổi thì đổi idempotency key: lần đặt trước có thể đã thành đơn mà
        // không nhận được phản hồi (mất mạng); đặt lại với mâm KHÁC không được trả về đơn cũ đó.
        setQty: (menuId, item, qty) =>
          set((state) => {
            const base = state.menuId === menuId ? state : emptyCart(menuId);
            return {
              ...base,
              lines: setLineQty(base.lines, item, qty),
              idempotencyKey: newIdempotencyKey(),
            };
          }),
        removeLine: (menuItemId) =>
          set((state) => ({
            lines: state.lines.filter((line) => line.menuItemId !== menuItemId),
            idempotencyKey: newIdempotencyKey(),
          })),
        replaceLines: (lines) => set({ lines, idempotencyKey: newIdempotencyKey() }),
        setNote: (note) =>
          set({ note: note.slice(0, MAX_NOTE_LENGTH), idempotencyKey: newIdempotencyKey() }),
        renewIdempotencyKey: () => set({ idempotencyKey: newIdempotencyKey() }),
        resetForMenu: (menuId) => set(emptyCart(menuId)),
        completeOrder: () => set({ lines: [], note: '', idempotencyKey: newIdempotencyKey() }),
        setCheckingOut: (isCheckingOut) => set({ isCheckingOut }),
      }),
      {
        name: CART_STORAGE_KEY,
        version: CART_STORAGE_VERSION,
        storage,
        partialize: ({ menuId, lines, note, idempotencyKey }) => ({
          menuId,
          lines,
          note,
          idempotencyKey,
        }),
        merge: (persisted, current) => ({ ...current, ...restoreCart(persisted) }),
      },
    ),
  );
}

export const cartStore = createCartStore(createJSONStorage<CartData>(() => window.localStorage));

/** Đọc giỏ trong component; truyền selector để chỉ vẽ lại khi phần cần dùng thay đổi. */
export function useCart<T>(selector: (state: CartState) => T): T {
  return useStore(cartStore, selector);
}
