import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSession } from '@client/hooks/useSession';
import { backlogCount } from '@client/lib/admin/orders-board';
import {
  fetchBacklogCounts,
  fetchOrdersBoard,
  fetchPendingRefunds,
  fetchUnmatchedTransactions,
} from '@client/lib/admin/orders-board-repository';
import { postApi } from '@client/lib/api';
import { supabase } from '@client/lib/supabase';
import type { AdminMenuDto } from '@shared/admin-api';
import type {
  AdminCancelBody,
  AssignTransactionBody,
  AssignTransactionDto,
  IgnoreTransactionBody,
  IgnoreTransactionDto,
  ManualRefundBody,
  RefundDto,
} from '@shared/admin-operations';
import type { OrderDto } from '@shared/order-api';
import { adminMenuKeys } from './useAdminMenu';

// Hook dữ liệu cho trang admin vận hành /admin/orders (Phase 8, PLAN mục 15.7). Đọc qua Supabase
// (RLS admin), ghi qua Worker. Lỗi mutation đổi ra câu tiếng Việt bằng describeError rồi hiện toast.

export const adminOrdersKeys = {
  all: ['admin', 'orders'] as const,
  board: (menuDate: string) => ['admin', 'orders', 'board', menuDate] as const,
  refunds: ['admin', 'orders', 'refunds'] as const,
  transactions: ['admin', 'orders', 'transactions'] as const,
  backlog: ['admin', 'orders', 'backlog'] as const,
};

/** Hỏi lại database định kỳ, phòng khi Realtime rớt (PLAN mục 15.7). */
const POLL_INTERVAL_MS = 20 * 1000;
/** Huy hiệu ở thanh bên: mọi trang admin đều thấy nên hỏi thưa hơn. */
const BACKLOG_POLL_INTERVAL_MS = 60 * 1000;
/** Một lần tiền về sinh vài thay đổi liền nhau (giao dịch, đơn, dòng hoàn): gộp lại tải một lần. */
const REALTIME_DEBOUNCE_MS = 300;

/** Menu và đơn của một ngày ("YYYY-MM-DD", giờ VN): tab Gửi quán và Phát cơm. */
export function useOrdersBoard(menuDate: string) {
  return useQuery({
    queryKey: adminOrdersKeys.board(menuDate),
    queryFn: () => fetchOrdersBoard(menuDate),
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/** Tab Cần hoàn tiền: mọi dòng hoàn chưa chuyển, không lọc theo ngày. */
export function usePendingRefunds() {
  return useQuery({
    queryKey: adminOrdersKeys.refunds,
    queryFn: fetchPendingRefunds,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/** Tab Giao dịch chưa khớp: mọi giao dịch `no_order`, không lọc theo ngày. */
export function useUnmatchedTransactions() {
  return useQuery({
    queryKey: adminOrdersKeys.transactions,
    queryFn: fetchUnmatchedTransactions,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/** Số việc còn tồn (cần hoàn + giao dịch chưa khớp) cho huy hiệu cạnh mục "Đơn hàng". */
export function useBacklogCount() {
  return useQuery({
    queryKey: adminOrdersKeys.backlog,
    queryFn: fetchBacklogCounts,
    select: (counts) => backlogCount(counts.refunds, counts.transactions),
    refetchInterval: BACKLOG_POLL_INTERVAL_MS,
  });
}

/**
 * Nghe Realtime các bảng `orders`, `refunds`, `bank_transactions` (admin thấy mọi dòng nhờ RLS);
 * có thay đổi thì tải lại mọi dữ liệu của trang. Trả về true khi kênh đang nghe được, để hiện
 * "Cập nhật trực tiếp". Không nghe được thì các query vẫn tự hỏi lại mỗi 20 giây.
 */
export function useAdminOrdersLive(): boolean {
  const queryClient = useQueryClient();
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => void queryClient.invalidateQueries({ queryKey: adminOrdersKeys.all }),
        REALTIME_DEBOUNCE_MS,
      );
    };

    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase
        // Tên kênh riêng cho mỗi lần mở: supabase.channel() trả lại kênh cũ nếu trùng tên, mà kênh
        // cũ có thể đang được gỡ (StrictMode, rời trang rồi vào lại ngay).
        .channel(`admin-orders-${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refresh)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'refunds' }, refresh)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'bank_transactions' },
          refresh,
        )
        .subscribe((status) => {
          setIsLive(status === 'SUBSCRIBED');
          // Vừa nối lại sau khi rớt: có thể đã lỡ thay đổi nên tải lại một lần.
          if (status === 'SUBSCRIBED') refresh();
        });
    } catch (error) {
      // Trình duyệt chặn WebSocket...: vẫn còn hỏi lại định kỳ, không được làm sập trang.
      console.warn('Không nghe được Realtime, dùng hỏi lại định kỳ:', error);
    }

    return () => {
      window.clearTimeout(timer);
      setIsLive(false);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  return isLive;
}

export interface AdminCancelInput extends AdminCancelBody {
  orderId: string;
}

export interface AssignTransactionInput extends AssignTransactionBody {
  sepayId: number;
}

export interface RefundTransactionInput {
  sepayId: number;
  body: ManualRefundBody;
}

export interface IgnoreTransactionInput extends IgnoreTransactionBody {
  sepayId: number;
}

/**
 * Một thao tác vận hành qua API Worker (admin; Worker gọi RPC bằng service role). Xong việc nào
 * cũng tải lại dữ liệu trang này và trang menu (hủy đơn trả suất, "Cơm đã tới" đổi trạng thái menu).
 * Mỗi thao tác một hook để mỗi dòng chỉ tạo đúng mutation nó dùng.
 */
function useAdminWrite<TInput, TResult>(
  request: (input: TInput, accessToken: string | undefined) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const accessToken = session?.access_token;
  return useMutation({
    mutationFn: (input: TInput) => request(input, accessToken),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: adminOrdersKeys.all });
      await queryClient.invalidateQueries({ queryKey: adminMenuKeys.all });
    },
  });
}

/** "Cơm đã tới · báo Discord". */
export function useMarkDelivered() {
  return useAdminWrite((menuId: number, token) =>
    postApi<AdminMenuDto>(`/admin/menus/${menuId}/delivered`, token),
  );
}

/** Admin hủy đơn bất kỳ (đơn đã trả → dòng hoàn cả phí). */
export function useAdminCancelOrder() {
  return useAdminWrite(({ orderId, note }: AdminCancelInput, token) =>
    postApi<OrderDto>(`/admin/orders/${encodeURIComponent(orderId)}/cancel`, token, { note }),
  );
}

/** Gán giao dịch chưa khớp vào đơn theo mã. */
export function useAssignTransaction() {
  return useAdminWrite(({ sepayId, orderCode }: AssignTransactionInput, token) =>
    postApi<AssignTransactionDto>(`/admin/transactions/${sepayId}/assign`, token, { orderCode }),
  );
}

/** Tạo yêu cầu hoàn tay cho giao dịch chưa khớp. */
export function useRefundTransaction() {
  return useAdminWrite(({ sepayId, body }: RefundTransactionInput, token) =>
    postApi<RefundDto>(`/admin/transactions/${sepayId}/refund`, token, body),
  );
}

/** Bỏ qua giao dịch không cần gán, không cần hoàn (lý do bắt buộc). */
export function useIgnoreTransaction() {
  return useAdminWrite(({ sepayId, note }: IgnoreTransactionInput, token) =>
    postApi<IgnoreTransactionDto>(`/admin/transactions/${sepayId}/ignore`, token, { note }),
  );
}

/** "Đã hoàn": đánh dấu dòng hoàn đã chuyển xong. */
export function useMarkRefundDone() {
  return useAdminWrite((refundId: number, token) =>
    postApi<RefundDto>(`/admin/refunds/${refundId}/done`, token),
  );
}
