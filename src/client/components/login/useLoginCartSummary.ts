import { useQueryClient } from '@tanstack/react-query';
import { formatVnd } from '@shared/money';
import { homeMenuKeys } from '@client/hooks/useHomeMenu';
import { cartTotals } from '@client/lib/cart/cart';
import { useCart } from '@client/lib/cart/cart-store';
import type { HomeMenuData } from '@client/lib/menu/home-menu-repository';
import type { LoginCartSummary } from './LoginDialogBody';

/**
 * Chip vàng "Mâm của bạn: N suất · X đ" trong hộp đăng nhập (PLAN mục 15.1), cùng tổng tiền với
 * "Mâm của bạn" (gồm phí dịch vụ). Ẩn khi giỏ trống (VD mở từ nút "Đăng nhập" trên header), hoặc
 * khi giỏ không thuộc menu đang hiện ở trang chủ (giỏ cũ chưa kịp dọn).
 */
export function useLoginCartSummary(): LoginCartSummary | null {
  const queryClient = useQueryClient();
  const lines = useCart((state) => state.lines);
  const cartMenuId = useCart((state) => state.menuId);
  if (lines.length === 0) return null;

  const home = queryClient.getQueryData<HomeMenuData>(homeMenuKeys.all);
  if (!home?.menu || home.menu.id !== cartMenuId) return null;

  const totals = cartTotals(lines, home.settings.serviceFee);
  return { portionCount: totals.portionCount, totalLabel: formatVnd(totals.total) };
}
