import type { AdminDish, AdminMenuItem } from '@client/lib/admin/menu-data';
import type { BoardLine, BoardMenu, BoardOrder } from '@client/lib/admin/orders-board';
import { formatVnd } from '@shared/money';

// Câu chữ và luật hiển thị (thuần) của hộp "Đổi món" (Phase 11, PLAN mục Phase 11): admin đổi món
// trên đơn khi quán báo hết, tiền đơn giữ nguyên, người đặt được báo.

/** Lời nhắn mặc định cho người đặt. */
export const DEFAULT_SWAP_NOTE = 'Quán báo hết món';

/** Đổi được khi đơn còn hiệu lực (chờ trả hoặc đã trả) và cơm chưa giao (admin_swap_order_item). */
export function canSwapOrder(
  order: Pick<BoardOrder, 'status'>,
  menu: Pick<BoardMenu, 'deliveredAt'> | null,
): boolean {
  if (!menu || menu.deliveredAt) return false;
  return order.status === 'paid' || order.status === 'pending_payment';
}

/** "Cá kho riềng ×2", dòng đã đổi thì thêm "(đổi từ Thịt rang cháy cạnh)". */
export function swapLineLabel(line: Pick<BoardLine, 'dishName' | 'qty' | 'swappedFrom'>): string {
  const base = `${line.dishName} ×${line.qty}`;
  return line.swappedFrom ? `${base} (đổi từ ${line.swappedFrom})` : base;
}

/** Suất còn lại của món thay: "còn 3 suất", "hết", "không giới hạn"; món đang tắt thì nói thêm. */
export function portionsLeftLabel(
  item: Pick<AdminMenuItem, 'quota' | 'taken' | 'isAvailable'>,
): string {
  let label: string;
  if (item.quota === null) label = 'không giới hạn';
  else {
    const left = item.quota - item.taken;
    label = left > 0 ? `còn ${left} suất` : 'hết';
  }
  return item.isAvailable ? label : `${label} · đang tắt`;
}

/** Món trong thực đơn hôm nay để đổi sang: mọi món trừ món của dòng đang đổi. */
export function menuTargets(
  items: readonly AdminMenuItem[],
  line: Pick<BoardLine, 'menuItemId'>,
): AdminMenuItem[] {
  return items.filter((item) => item.id !== line.menuItemId);
}

/** "Món khác của quán": món trong danh mục (chưa lưu trữ) chưa có trong thực đơn hôm nay. */
export function catalogTargets(
  dishes: readonly AdminDish[],
  items: readonly Pick<AdminMenuItem, 'dishId'>[],
): AdminDish[] {
  const onMenu = new Set(items.map((item) => item.dishId));
  return dishes.filter((dish) => !onMenu.has(dish.id));
}

/** Món thay đang chọn: một món trong thực đơn hôm nay, hoặc một món trong danh mục. */
export type SwapChoice =
  | { kind: 'menu'; menuItemId: number; name: string }
  | { kind: 'dish'; dishId: number; name: string };

/** "Cá kho riềng ×2 → Gà rang gừng ×2 · Tiền đơn giữ nguyên 147.000đ". */
export function swapSummary(
  line: Pick<BoardLine, 'dishName'>,
  qty: number,
  choice: SwapChoice | null,
  total: number,
): string {
  const target = choice ? `${choice.name} ×${qty}` : '…';
  return `${line.dishName} ×${qty} → ${target} · Tiền đơn giữ nguyên ${formatVnd(total)}`;
}

/** Body gửi Worker (kiểm tra lại bằng adminSwapBodySchema trước khi gửi). */
export function swapBody(
  line: Pick<BoardLine, 'id'>,
  qty: number,
  choice: SwapChoice,
  note: string,
) {
  const trimmed = note.trim();
  const target =
    choice.kind === 'menu' ? { toMenuItemId: choice.menuItemId } : { toDishId: choice.dishId };
  return {
    orderItemId: line.id,
    qty,
    ...target,
    ...(trimmed ? { note: trimmed } : {}),
  };
}
