import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelOrder } from '@client/lib/orders/orders-api';
import { fetchOrder, fetchPendingOrder } from '@client/lib/orders/orders-repository';
import { homeMenuKeys } from './useHomeMenu';
import { useSession } from './useSession';

export const orderKeys = {
  all: ['orders'] as const,
  pending: (userId: string | undefined) => ['orders', 'pending', userId] as const,
  detail: (userId: string | undefined, orderId: string) =>
    ['orders', 'detail', userId, orderId] as const,
};

/** Đơn đang chờ thanh toán của mình (cho dialog "Bạn còn một đơn chưa thanh toán"). */
export function usePendingOrder(enabled: boolean) {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: orderKeys.pending(userId),
    queryFn: () => {
      if (!userId) throw new Error('Chưa đăng nhập nên chưa đọc được đơn.');
      return fetchPendingOrder(userId);
    },
    enabled: enabled && userId !== undefined,
  });
}

/** Một đơn của mình kèm các món; `data` = null khi không thấy đơn. */
export function useOrder(orderId: string) {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: orderKeys.detail(userId, orderId),
    queryFn: () => {
      if (!userId) throw new Error('Chưa đăng nhập nên chưa đọc được đơn.');
      return fetchOrder(userId, orderId);
    },
    enabled: userId !== undefined,
  });
}

/** Hủy đơn của mình qua Worker. Xong thì tải lại đơn và menu (suất được trả lại mâm). */
export function useCancelOrder() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => cancelOrder(orderId, session?.access_token),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
        queryClient.invalidateQueries({ queryKey: homeMenuKeys.all }),
      ]),
  });
}
