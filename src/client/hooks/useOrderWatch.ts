import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { fetchOrder, type OrderView } from '@client/lib/orders/orders-repository';
import { shouldWatchOrder } from '@client/lib/payments/payment-view';
import { watchTableChanges } from '@client/lib/supabase';
import { orderKeys } from './useOrders';
import { useSession } from './useSession';

/** Hỏi lại database định kỳ, phòng khi Realtime rớt (PLAN mục 11.3). */
const POLL_INTERVAL_MS = 5 * 1000;

function isWatching(order: OrderView | null | undefined): boolean {
  return !!order && shouldWatchOrder(order, new Date());
}

/**
 * Đơn trên trang thanh toán, tự cập nhật khi tiền về (PLAN mục 11.3): nghe Realtime bảng `orders`
 * (lọc đúng đơn này; RLS chỉ cho thấy đơn của mình) và hỏi lại mỗi 5 giây để dự phòng. Thôi
 * theo dõi khi tab bị ẩn (TanStack Query tự dừng hỏi lại), khi đơn không còn "chờ thanh toán"
 * trong database, hoặc đã quá hạn hơn 10 phút (tiền chuyển kịp hạn có thể tới muộn).
 */
export function useOrderWatch(orderId: string) {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  const queryKey = orderKeys.detail(userId, orderId);

  const query = useQuery({
    queryKey,
    queryFn: () => {
      if (!userId) throw new Error('Chưa đăng nhập nên chưa đọc được đơn.');
      return fetchOrder(userId, orderId);
    },
    enabled: userId !== undefined,
    refetchInterval: (current) => (isWatching(current.state.data) ? POLL_INTERVAL_MS : false),
    refetchOnWindowFocus: true,
  });

  const watching = isWatching(query.data);
  useEffect(() => {
    if (!watching || !userId) return;
    // Không mở được Realtime thì watchTableChanges chỉ ghi cảnh báo: vẫn còn hỏi lại mỗi 5 giây.
    return watchTableChanges(
      `order-${orderId}`,
      [{ table: 'orders', filter: `id=eq.${orderId}` }],
      () => void queryClient.invalidateQueries({ queryKey: orderKeys.detail(userId, orderId) }),
    );
  }, [orderId, queryClient, userId, watching]);

  return query;
}
