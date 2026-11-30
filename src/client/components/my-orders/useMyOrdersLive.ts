import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { myOrdersKeys } from '@client/hooks/useMyOrders';
import { useSession } from '@client/hooks/useSession';
import { watchTableChanges } from '@client/lib/supabase';

/**
 * "Đơn của tôi" tự cập nhật qua Realtime: đơn của mình đổi (tiền về, admin đổi món ở Phase 11 ghi
 * `orders.items_changed_at`, admin hủy...) thì tải lại danh sách. RLS chỉ gửi đơn của chính mình;
 * lọc thêm theo user_id cho chắc. Không mở được Realtime thì vẫn còn tải lại khi quay lại tab.
 */
export function useMyOrdersLive(): void {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    return watchTableChanges(
      `my-orders-${userId}`,
      [{ table: 'orders', filter: `user_id=eq.${userId}` }],
      () => void queryClient.invalidateQueries({ queryKey: myOrdersKeys.list(userId) }),
    );
  }, [queryClient, userId]);
}
