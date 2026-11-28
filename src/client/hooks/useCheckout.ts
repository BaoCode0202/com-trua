import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ERROR_CODES, errorMessage, type ErrorMessageContext } from '@shared/errors';
import type { CreateOrderBody, OrderDto } from '@shared/order-api';
import { ApiError } from '@client/lib/api';
import { cartStore } from '@client/lib/cart/cart-store';
import type { HomePhase } from '@client/lib/menu/home-menu';
import type { HomeMenuData } from '@client/lib/menu/home-menu-repository';
import { classifyCheckoutError } from '@client/lib/orders/checkout-error';
import { buildOrderBody, isDeadReplay } from '@client/lib/orders/order-body';
import { orderPayPath } from '@client/lib/orders/order-paths';
import { createOrder } from '@client/lib/orders/orders-api';
import { dismissToast, showToast } from '@client/lib/toast';
import { homeMenuKeys } from './useHomeMenu';
import { useOpenLoginDialog } from './useOpenLoginDialog';
import { orderKeys } from './useOrders';
import { useSession } from './useSession';

/** Hộp thoại sau khi đặt không được (PLAN mục 15.9, mockup ThongBao). */
export type CheckoutDialog =
  /** "Ối! <món> vừa hết suất": đã bỏ `removedQty` suất món đó khỏi mâm, tổng mới đọc từ giỏ. */
  | { kind: 'sold-out'; itemName: string; removedQty: number }
  /** "Bạn còn một đơn chưa thanh toán": đọc đơn đó bằng usePendingOrder. */
  | { kind: 'pending-order' };

export interface Checkout {
  /** Gửi đặt đơn. Chưa đăng nhập thì mở hộp đăng nhập; đăng nhập xong tự đặt (useResumeCheckout). */
  submit: () => void;
  isSubmitting: boolean;
  dialog: CheckoutDialog | null;
  closeDialog: () => void;
}

const NETWORK_TOAST_ID = 'checkout-network';
const LIMIT_CODES: ReadonlySet<string> = new Set([
  ERROR_CODES.INVALID_QTY,
  ERROR_CODES.TOO_MANY_ORDERS,
]);

function closedMessage(phase: HomePhase | null): string {
  return errorMessage(
    phase === 'shop-closed' ? ERROR_CODES.SHOP_CLOSED : ERROR_CODES.MENU_NOT_OPEN,
  );
}

function limitsOf(data: HomeMenuData | undefined): ErrorMessageContext {
  return {
    maxQtyPerOrder: data?.settings.maxQtyPerOrder,
    maxOrdersPerDay: data?.settings.maxOrdersPerDay,
  };
}

/**
 * Luồng bấm "Đặt cơm thôi!" (PLAN mục 10, 15.2): gửi giỏ hiện tại kèm idempotency key của giỏ,
 * thành công thì xoá giỏ và sang trang thanh toán; lỗi thì mở hộp thoại hoặc toast tương ứng.
 */
export function useCheckout(data: HomeMenuData | undefined, phase: HomePhase | null): Checkout {
  const { status, session } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const openLoginDialog = useOpenLoginDialog({ resumeCheckout: true });
  const [dialog, setDialog] = useState<CheckoutDialog | null>(null);

  // Việc dọn giỏ nằm ở cấp mutation: vẫn chạy khi người dùng đã rời trang trước lúc có phản hồi
  // (callback truyền vào `mutate` thì không chạy nữa).
  const mutation = useMutation({
    mutationFn: (body: CreateOrderBody) => createOrder(body, session?.access_token),
    onMutate: () => cartStore.getState().setCheckingOut(true),
    onSettled: () => cartStore.getState().setCheckingOut(false),
    onSuccess: (order: OrderDto) => {
      if (isDeadReplay(order.status)) {
        // Mâm này chưa thành đơn nào (đơn cũ cùng key đã hết hạn/bị hủy): giữ mâm, đổi key.
        cartStore.getState().renewIdempotencyKey();
        return;
      }
      cartStore.getState().completeOrder();
      dismissToast(NETWORK_TOAST_ID);
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: homeMenuKeys.all }),
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
      ]);
    },
  });

  const refreshMenu = useCallback(
    () => queryClient.invalidateQueries({ queryKey: homeMenuKeys.all }),
    [queryClient],
  );

  // Nút "Thử lại" trong toast gọi bản submit mới nhất; lần đặt lại sau khi gặp đơn cũ đã chết gọi
  // bản "đặt lại" mới nhất (một lần duy nhất).
  const submitRef = useRef<() => void>(() => {});
  const retryAfterDeadReplayRef = useRef<() => void>(() => {});

  const limitsForMessage = useCallback(
    async (error: unknown): Promise<ErrorMessageContext> => {
      if (!(error instanceof ApiError) || !LIMIT_CODES.has(error.code)) return limitsOf(data);
      // Admin có thể vừa đổi giới hạn: tải lại Cài đặt để câu báo nói đúng số mới (và để
      // useCartSync bớt mâm về giới hạn mới).
      await refreshMenu();
      return limitsOf(queryClient.getQueryData<HomeMenuData>(homeMenuKeys.all));
    },
    [data, queryClient, refreshMenu],
  );

  const handleFailure = useCallback(
    async (error: unknown) => {
      const failure = classifyCheckoutError(error, await limitsForMessage(error));
      switch (failure.kind) {
        case 'sold-out': {
          const cart = cartStore.getState();
          const line = cart.lines.find((entry) => entry.menuItemId === failure.menuItemId);
          void refreshMenu();
          if (!line) {
            showToast({ kind: 'error', title: errorMessage(ERROR_CODES.SOLD_OUT) });
            return;
          }
          cart.removeLine(line.menuItemId);
          setDialog({ kind: 'sold-out', itemName: line.name, removedQty: line.qty });
          return;
        }
        case 'pending-order':
          void queryClient.invalidateQueries({ queryKey: orderKeys.all });
          setDialog({ kind: 'pending-order' });
          return;
        case 'menu-changed':
          showToast({ kind: 'warning', title: failure.message });
          void refreshMenu();
          return;
        case 'retryable':
          showToast({
            kind: 'error',
            title: failure.message,
            id: NETWORK_TOAST_ID,
            action: { label: 'Thử lại', onClick: () => submitRef.current() },
          });
          return;
        case 'message':
          showToast({ kind: 'error', title: failure.message });
      }
    },
    [limitsForMessage, queryClient, refreshMenu],
  );

  const submitOnce = useCallback(
    (isRetryAfterDeadReplay: boolean) => {
      const cart = cartStore.getState();
      if (cart.isCheckingOut) return;
      const menu = data?.menu;
      if (!menu || cart.menuId !== menu.id || cart.lines.length === 0) return;
      if (phase !== 'open') {
        showToast({ kind: 'warning', title: closedMessage(phase) });
        return;
      }
      if (status !== 'signed-in') {
        openLoginDialog();
        return;
      }

      mutation.mutate(buildOrderBody(cart, menu.id), {
        onSuccess: (order) => {
          if (!isDeadReplay(order.status)) {
            void navigate(orderPayPath(order.id));
            return;
          }
          // onSuccess cấp mutation đã đổi key cho mâm này: đặt lại đúng một lần, không lặp mãi.
          if (isRetryAfterDeadReplay) {
            showToast({ kind: 'error', title: errorMessage(ERROR_CODES.INTERNAL_ERROR) });
            return;
          }
          retryAfterDeadReplayRef.current();
        },
        onError: (error) => void handleFailure(error),
      });
    },
    [data, handleFailure, mutation, navigate, openLoginDialog, phase, status],
  );

  const submit = useCallback(() => submitOnce(false), [submitOnce]);

  useEffect(() => {
    submitRef.current = submit;
    retryAfterDeadReplayRef.current = () => submitOnce(true);
  }, [submit, submitOnce]);

  const closeDialog = useCallback(() => setDialog(null), []);

  return { submit, isSubmitting: mutation.isPending, dialog, closeDialog };
}
