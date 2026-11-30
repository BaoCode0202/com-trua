import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { cartStore } from '@client/lib/cart/cart-store';
import { HOME_PATH, type LoginNavigationState } from '@client/lib/login-intent';
import { portionsByMenuItem } from '@client/lib/orders/order-line';
import type { OrderLineView } from '@client/lib/orders/orders-repository';

/** Những gì cần để xếp lại mâm: trang thanh toán (OrderView) và "Đơn của tôi" (MyOrder) đều có. */
export interface ReorderSource {
  menuId: number;
  note: string | null;
  lines: readonly Pick<
    OrderLineView,
    'menuItemId' | 'dishName' | 'qty' | 'unitPrice' | 'swappedFrom'
  >[];
}

/**
 * "Đặt lại mâm này" (PLAN mục 11.3): xếp lại đúng các món của đơn hết hạn vào giỏ, về trang chủ và
 * tự đặt luôn qua luồng đặt đơn sẵn có (useResumeCheckout). Nhờ vậy mọi tình huống (món vừa hết,
 * mâm đã chốt, còn đơn chờ...) đều có hộp thoại và toast như khi bấm "Đặt cơm thôi!"; giỏ mới
 * có idempotency key mới, không bao giờ bị trả về đơn cũ.
 */
export function useReorder(): (order: ReorderSource) => void {
  const navigate = useNavigate();

  return useCallback(
    (order: ReorderSource) => {
      const cart = cartStore.getState();
      cart.resetForMenu(order.menuId);
      // Hai dòng cùng món (một dòng đổi món giữ giá cũ, Phase 11) là một món trong giỏ: cộng suất,
      // lấy giá của dòng không đổi nếu có. Giá thật khi đặt lại vẫn do database tính.
      for (const portions of portionsByMenuItem(order.lines)) {
        const lines = order.lines.filter((line) => line.menuItemId === portions.menuItemId);
        const priced = lines.find((line) => !line.swappedFrom) ?? lines[0];
        cart.setQty(
          order.menuId,
          { id: portions.menuItemId, name: portions.dishName, price: priced.unitPrice },
          portions.qty,
        );
      }
      cart.setNote(order.note ?? '');
      const state: LoginNavigationState = { resumeCheckout: true };
      void navigate(HOME_PATH, { state });
    },
    [navigate],
  );
}
