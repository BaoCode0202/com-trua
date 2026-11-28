import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { cartStore } from '@client/lib/cart/cart-store';
import { HOME_PATH, type LoginNavigationState } from '@client/lib/login-intent';
import type { OrderView } from '@client/lib/orders/orders-repository';

/**
 * "Đặt lại mâm này" (PLAN mục 11.3): xếp lại đúng các món của đơn hết hạn vào giỏ, về trang chủ và
 * tự đặt luôn qua luồng đặt đơn sẵn có (useResumeCheckout). Nhờ vậy mọi tình huống (món vừa hết,
 * mâm đã chốt, còn đơn chờ...) đều có hộp thoại và toast như khi bấm "Đặt cơm thôi!"; giỏ mới
 * có idempotency key mới, không bao giờ bị trả về đơn cũ.
 */
export function useReorder(): (order: OrderView) => void {
  const navigate = useNavigate();

  return useCallback(
    (order: OrderView) => {
      const cart = cartStore.getState();
      cart.resetForMenu(order.menuId);
      for (const line of order.lines) {
        cart.setQty(
          order.menuId,
          { id: line.menuItemId, name: line.dishName, price: line.unitPrice },
          line.qty,
        );
      }
      cart.setNote(order.note ?? '');
      const state: LoginNavigationState = { resumeCheckout: true };
      void navigate(HOME_PATH, { state });
    },
    [navigate],
  );
}
