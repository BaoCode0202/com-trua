import { itemStock, type PublicMenuItem } from '@client/lib/menu/home-menu';

// Logic thuần của "Mâm của bạn" (giỏ hàng, PLAN mục 15.2). Mọi hàm trả mảng mới, không sửa mảng cũ.
// Tên và giá chép vào từng dòng chỉ để hiển thị (VD chip trong hộp đăng nhập); giá thật do DB tính.

export interface CartLine {
  menuItemId: number;
  name: string;
  /** Giá một suất (đồng) lúc xem menu gần nhất. */
  price: number;
  qty: number;
}

export interface CartTotals {
  portionCount: number;
  /** Tiền món (đồng). */
  subtotal: number;
  /** Phí dịch vụ của đơn này (0 khi giỏ trống). */
  serviceFee: number;
  /** Tạm tính để hiển thị; số chính thức do database tính khi tạo đơn. */
  total: number;
}

type MenuItemRef = Pick<PublicMenuItem, 'id' | 'name' | 'price'>;

export function portionCount(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export function cartTotals(lines: readonly CartLine[], serviceFee: number): CartTotals {
  const count = portionCount(lines);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const fee = count > 0 ? serviceFee : 0;
  return { portionCount: count, subtotal, serviceFee: fee, total: subtotal + fee };
}

export function lineQty(lines: readonly CartLine[], menuItemId: number): number {
  return lines.find((line) => line.menuItemId === menuItemId)?.qty ?? 0;
}

/** Đặt số suất của một món; 0 thì bỏ món khỏi mâm. Món mới thêm vào cuối. */
export function setLineQty(lines: readonly CartLine[], item: MenuItemRef, qty: number): CartLine[] {
  if (qty <= 0) return lines.filter((line) => line.menuItemId !== item.id);

  const updated: CartLine = { menuItemId: item.id, name: item.name, price: item.price, qty };
  const exists = lines.some((line) => line.menuItemId === item.id);
  if (!exists) return [...lines, updated];
  return lines.map((line) => (line.menuItemId === item.id ? updated : line));
}

/**
 * Số suất tối đa được chọn cho một món: không quá số suất còn lại của món, và cả mâm không quá
 * `maxQtyPerOrder` suất.
 */
export function maxQtyForItem(
  lines: readonly CartLine[],
  item: Pick<PublicMenuItem, 'id' | 'quota' | 'taken' | 'isAvailable'>,
  maxQtyPerOrder: number,
): number {
  const stock = itemStock(item);
  if (stock.isSoldOut) return 0;
  const otherPortions = portionCount(lines) - lineQty(lines, item.id);
  const orderRoom = Math.max(0, maxQtyPerOrder - otherPortions);
  return stock.remaining === null ? orderRoom : Math.min(stock.remaining, orderRoom);
}

export interface CartAdjustment {
  name: string;
  /** Còn lại bao nhiêu suất của món này trong mâm (0 = đã bỏ hẳn). */
  qty: number;
}

export interface ReconcileResult {
  lines: CartLine[];
  /** Món đã bỏ khỏi mâm vì hết suất, bị tắt hoặc không còn trong menu. */
  removed: CartAdjustment[];
  /** Món giảm số suất vì chỉ còn ít hơn số đã chọn. */
  reduced: CartAdjustment[];
  /** Mâm vượt số suất tối đa mỗi đơn (admin vừa hạ giới hạn) nên đã bớt từ các món thêm sau cùng. */
  trimmedToLimit: boolean;
  changed: boolean;
}

/** Bớt suất từ các món thêm sau cùng cho tới khi cả mâm không quá `maxQtyPerOrder` suất. */
function trimToLimit(lines: readonly CartLine[], maxQtyPerOrder: number): CartLine[] {
  let excess = portionCount(lines) - maxQtyPerOrder;
  if (excess <= 0) return [...lines];
  const trimmed: CartLine[] = [];
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    const cut = Math.min(line.qty, excess);
    excess -= cut;
    if (line.qty - cut > 0) trimmed.unshift({ ...line, qty: line.qty - cut });
  }
  return trimmed;
}

/**
 * Đối chiếu mâm với menu vừa tải (PLAN mục 15.2): bỏ món hết suất, giảm số suất về số còn lại,
 * giữ cả mâm trong số suất tối đa mỗi đơn, cập nhật tên và giá. `changed` = false thì không cần
 * ghi lại giỏ.
 */
export function reconcileCart(
  lines: readonly CartLine[],
  items: readonly PublicMenuItem[],
  maxQtyPerOrder: number,
): ReconcileResult {
  const removed: CartAdjustment[] = [];
  const reduced: CartAdjustment[] = [];
  const next: CartLine[] = [];

  for (const line of lines) {
    const item = items.find((candidate) => candidate.id === line.menuItemId);
    const stock = item ? itemStock(item) : null;
    if (!item || !stock || stock.isSoldOut) {
      removed.push({ name: line.name, qty: 0 });
      continue;
    }
    const qty = stock.remaining === null ? line.qty : Math.min(line.qty, stock.remaining);
    if (qty < line.qty) reduced.push({ name: item.name, qty });
    next.push({ menuItemId: item.id, name: item.name, price: item.price, qty });
  }

  const withinLimit = trimToLimit(next, maxQtyPerOrder);
  const trimmedToLimit = portionCount(withinLimit) < portionCount(next);
  const changed =
    withinLimit.length !== lines.length ||
    withinLimit.some((line, index) => {
      const before = lines[index];
      return (
        line.menuItemId !== before.menuItemId ||
        line.qty !== before.qty ||
        line.price !== before.price ||
        line.name !== before.name
      );
    });
  return { lines: changed ? withinLimit : [...lines], removed, reduced, trimmedToLimit, changed };
}
