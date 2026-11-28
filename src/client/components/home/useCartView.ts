import { cartTotals, type CartLine, type CartTotals } from '@client/lib/cart/cart';
import { useCart } from '@client/lib/cart/cart-store';

const NO_LINES: CartLine[] = [];

export interface CartView {
  lines: CartLine[];
  note: string;
  totals: CartTotals;
}

/**
 * "Mâm của bạn" của menu đang hiện. Giỏ còn của menu khác (chưa kịp đồng bộ) thì coi như trống,
 * để không hiện món của hôm qua.
 */
export function useCartView(menuId: number | null, serviceFee: number): CartView {
  const cartMenuId = useCart((state) => state.menuId);
  const storedLines = useCart((state) => state.lines);
  const note = useCart((state) => state.note);
  const lines = menuId !== null && cartMenuId === menuId ? storedLines : NO_LINES;
  return { lines, note, totals: cartTotals(lines, serviceFee) };
}
