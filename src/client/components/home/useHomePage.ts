import { useCartSync } from '@client/hooks/useCartSync';
import { useCheckout, type Checkout } from '@client/hooks/useCheckout';
import { useHomeMenu } from '@client/hooks/useHomeMenu';
import { useMediaQuery } from '@client/hooks/useMediaQuery';
import { useResumeCheckout } from '@client/hooks/useResumeCheckout';
import {
  homePhase,
  type HomePhase,
  type PublicMenu,
  type PublicMenuItem,
  type PublicSettings,
} from '@client/lib/menu/home-menu';
import { useClosingSoonToast } from './useClosingSoonToast';
import { useCartView, type CartView } from './useCartView';
import { useDishCartActions, type DishCartActions } from './useDishCartActions';
import { useHomeClock } from './useHomeClock';

/** Thẻ món dạng lưới từ 640px; dưới đó là thẻ hàng ngang (NinhBinhMobile). */
const WIDE_QUERY = '(min-width: 640px)';
/** "Mâm của bạn" thành cột phải từ 1024px; dưới đó là thanh dưới cùng + Sheet (PLAN mục 14.6). */
const DESKTOP_QUERY = '(min-width: 1024px)';
const NO_ITEMS: PublicMenuItem[] = [];

export interface HomePageModel {
  now: Date;
  /** null khi menu chưa tải được lần nào. */
  phase: HomePhase | null;
  menu: PublicMenu | null;
  settings: PublicSettings | null;
  items: PublicMenuItem[];
  isLoading: boolean;
  error: unknown;
  retry: () => void;
  isRetrying: boolean;
  cart: CartView;
  actions: DishCartActions;
  checkout: Checkout;
  isWide: boolean;
  isDesktop: boolean;
}

/**
 * Mọi dữ liệu và hành vi của trang "Mâm hôm nay" (PLAN mục 15.2): menu tự tải lại, trạng thái mâm
 * tính theo giờ hiện tại, giỏ đồng bộ với menu, đặt đơn (kể cả tự đặt sau khi đăng nhập).
 */
export function useHomePage(): HomePageModel {
  const menuQuery = useHomeMenu();
  const data = menuQuery.data;
  const menu = data?.menu ?? null;
  const settings = data?.settings ?? null;
  const now = useHomeClock(menu?.closesAt ?? null);
  const phase = data ? homePhase(data.settings, menu, now) : null;

  useCartSync(data);
  const checkout = useCheckout(data, phase);
  useResumeCheckout(data !== undefined, checkout.submit);
  useClosingSoonToast(menu, phase, now);

  return {
    now,
    phase,
    menu,
    settings,
    items: data?.items ?? NO_ITEMS,
    isLoading: menuQuery.isPending,
    error: menuQuery.isError ? menuQuery.error : null,
    retry: () => void menuQuery.refetch(),
    isRetrying: menuQuery.isRefetching,
    cart: useCartView(menu?.id ?? null, settings?.serviceFee ?? 0),
    actions: useDishCartActions(menu, settings),
    checkout,
    isWide: useMediaQuery(WIDE_QUERY),
    isDesktop: useMediaQuery(DESKTOP_QUERY),
  };
}
