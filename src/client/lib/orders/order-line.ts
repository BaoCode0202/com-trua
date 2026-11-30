// Một dòng món của đơn (order_items), dùng chung cho trang thanh toán, "Đơn của tôi" và trang admin.
// Từ Phase 11 (migration 016) mỗi dòng có id riêng: một đơn có thể có hai dòng cùng món khác giá
// (VD Gà 42K đặt sẵn, cộng Gà giữ giá 45K đổi từ Cá đã hết), nên key và mọi phép gộp đi theo id.

export interface OrderLine {
  /** Khoá chính của dòng (order_items.id). */
  id: number;
  menuItemId: number;
  dishName: string;
  qty: number;
  /** Giá người đặt đã trả cho một suất; dòng đã đổi giữ giá của món gốc. */
  unitPrice: number;
  /** Tên món gốc trước khi admin đổi; null nếu chưa từng đổi. */
  swappedFrom: string | null;
  /** Lời nhắn của admin cho người đặt khi đổi (VD "Quán báo hết món"). */
  swapNote: string | null;
}

/** Cột `order_items(...)` như Supabase trả về. */
export interface OrderLineRow {
  id: number;
  menu_item_id: number;
  dish_name: string;
  qty: number;
  unit_price: number;
  swapped_from: string | null;
  swap_note: string | null;
}

export function toOrderLine(row: OrderLineRow): OrderLine {
  return {
    id: row.id,
    menuItemId: row.menu_item_id,
    dishName: row.dish_name,
    qty: row.qty,
    unitPrice: row.unit_price,
    swappedFrom: row.swapped_from,
    swapNote: row.swap_note,
  };
}

/** Lines Supabase trả về (thứ tự không chắc chắn) xếp theo id: dòng thêm khi đổi món nằm sau cùng. */
export function toOrderLines(rows: readonly OrderLineRow[]): OrderLine[] {
  return [...rows].sort((a, b) => a.id - b.id).map(toOrderLine);
}

type SwapInfo = Pick<OrderLine, 'swappedFrom' | 'swapNote'>;

/** "từ Cá kho riềng · Quán báo hết món" (đi sau nhãn "Đã đổi"); null với dòng chưa từng đổi. */
export function swapOrigin(line: SwapInfo): string | null {
  if (!line.swappedFrom) return null;
  const note = line.swapNote?.trim();
  return note ? `từ ${line.swappedFrom} · ${note}` : `từ ${line.swappedFrom}`;
}

/** "đổi từ Cá kho riềng · Quán báo hết món"; null với dòng chưa từng đổi. */
export function swapDetail(line: SwapInfo): string | null {
  const origin = swapOrigin(line);
  return origin && `đổi ${origin}`;
}

export interface MenuItemPortions {
  menuItemId: number;
  dishName: string;
  qty: number;
}

/**
 * Cộng số suất theo món (giữ thứ tự xuất hiện): hai dòng cùng món khác giá vẫn là một món khi đếm
 * suất (đặt lại mâm, tin gửi quán).
 */
export function portionsByMenuItem(
  lines: readonly Pick<OrderLine, 'menuItemId' | 'dishName' | 'qty'>[],
): MenuItemPortions[] {
  const byItem = new Map<number, MenuItemPortions>();
  for (const line of lines) {
    const current = byItem.get(line.menuItemId);
    byItem.set(line.menuItemId, {
      menuItemId: line.menuItemId,
      dishName: current?.dishName ?? line.dishName,
      qty: (current?.qty ?? 0) + line.qty,
    });
  }
  return [...byItem.values()];
}
