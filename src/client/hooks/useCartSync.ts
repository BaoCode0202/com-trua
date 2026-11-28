import { useEffect } from 'react';
import { reconcileCart, type ReconcileResult } from '@client/lib/cart/cart';
import { cartStore } from '@client/lib/cart/cart-store';
import type { HomeMenuData } from '@client/lib/menu/home-menu-repository';
import { showToast } from '@client/lib/toast';

function announceAdjustments(result: ReconcileResult, maxQtyPerOrder: number): void {
  for (const { name } of result.removed) {
    showToast({
      kind: 'error',
      title: `${name} vừa hết suất`,
      description: 'Mâm của bạn đã bỏ món này.',
    });
  }
  for (const { name, qty } of result.reduced) {
    showToast({
      kind: 'warning',
      title: `${name} chỉ còn ${qty} suất`,
      description: `Mâm của bạn đã giảm xuống ${qty} suất.`,
    });
  }
  if (result.trimmedToLimit) {
    showToast({
      kind: 'warning',
      title: `Mỗi đơn giờ tối đa ${maxQtyPerOrder} suất`,
      description: 'Mâm của bạn đã bớt các món thêm sau cùng.',
    });
  }
}

/**
 * Giữ "Mâm của bạn" khớp với menu đang hiện (PLAN mục 15.2): menu đổi thì bắt đầu giỏ mới (báo
 * nếu giỏ cũ còn món); mỗi lần menu tải lại thì bỏ món hết suất, giảm số suất về số còn lại, giữ
 * trong số suất tối đa mỗi đơn, rồi báo bằng toast. Bỏ qua lúc đang gửi đặt đơn: menu tải về lúc
 * đó đã tính cả suất của chính mình.
 */
export function useCartSync(data: HomeMenuData | undefined): void {
  useEffect(() => {
    if (!data?.menu) return;
    const cart = cartStore.getState();
    if (cart.isCheckingOut) return;
    if (cart.menuId !== data.menu.id) {
      const hadDishes = cart.lines.length > 0;
      cart.resetForMenu(data.menu.id);
      if (hadDishes) {
        showToast({
          kind: 'neutral',
          title: 'Mâm cũ đã chốt rồi',
          description: 'Mâm của bạn đã được dọn, bạn chọn lại món nhé.',
        });
      }
      return;
    }
    const result = reconcileCart(cart.lines, data.items, data.settings.maxQtyPerOrder);
    if (!result.changed) return;
    cart.replaceLines(result.lines);
    announceAdjustments(result, data.settings.maxQtyPerOrder);
  }, [data]);
}
