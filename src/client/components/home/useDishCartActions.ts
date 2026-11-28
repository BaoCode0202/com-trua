import { useCallback } from 'react';
import { lineQty, maxQtyForItem, portionCount } from '@client/lib/cart/cart';
import { cartStore } from '@client/lib/cart/cart-store';
import type { PublicMenu, PublicMenuItem, PublicSettings } from '@client/lib/menu/home-menu';
import { showToast } from '@client/lib/toast';

export interface DishCartActions {
  /** Nút "Chọn": thêm một suất, báo "Đã thêm … vào mâm" kèm nút "Hoàn tác". */
  choose: (item: PublicMenuItem) => void;
  /** Bộ cộng trừ: đặt số suất (0 = bỏ món khỏi mâm). */
  setQty: (item: PublicMenuItem, qty: number) => void;
}

/**
 * Thao tác thêm/bớt món vào "Mâm của bạn". Giới hạn (còn suất, tối đa mỗi đơn) đọc từ giỏ lúc bấm,
 * nên hai lần bấm liền nhau không vượt giới hạn.
 */
export function useDishCartActions(
  menu: PublicMenu | null,
  settings: Pick<PublicSettings, 'maxQtyPerOrder'> | null,
): DishCartActions {
  const maxQtyPerOrder = settings?.maxQtyPerOrder ?? 0;

  const setQty = useCallback(
    (item: PublicMenuItem, qty: number) => {
      if (!menu) return;
      cartStore.getState().setQty(menu.id, item, qty);
    },
    [menu],
  );

  const choose = useCallback(
    (item: PublicMenuItem) => {
      if (!menu) return;
      const cart = cartStore.getState();
      const lines = cart.menuId === menu.id ? cart.lines : [];
      const previousQty = lineQty(lines, item.id);
      if (maxQtyForItem(lines, item, maxQtyPerOrder) <= previousQty) {
        showToast({ kind: 'warning', title: `Mỗi đơn tối đa ${maxQtyPerOrder} suất thôi nhé.` });
        return;
      }
      cart.setQty(menu.id, item, previousQty + 1);
      showToast({
        kind: 'info',
        icon: 'plus',
        // Cùng id: bấm "Chọn" liền nhiều món thì toast mới thay toast cũ, không chồng lên nhau.
        id: 'cart-added',
        title: `Đã thêm ${item.name} vào mâm`,
        description: `Mâm của bạn giờ có ${portionCount(cartStore.getState().lines)} suất.`,
        action: {
          label: 'Hoàn tác',
          onClick: () => cartStore.getState().setQty(menu.id, item, previousQty),
        },
      });
    },
    [maxQtyPerOrder, menu],
  );

  return { choose, setQty };
}
