import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSession } from '@client/hooks/useSession';
import { backlogCount } from '@client/lib/admin/orders-board';
import {
  fetchBacklogCounts,
  fetchOrdersBoard,
  fetchPendingRefunds,
  fetchSuspectTransactions,
  fetchUnmatchedTransactions,
} from '@client/lib/admin/orders-board-repository';
import { postApi } from '@client/lib/api';
import { watchTableChanges } from '@client/lib/supabase';
import type { AdminMenuDto } from '@shared/admin-api';
import type {
  AcceptSuspectBody,
  AcceptSuspectDto,
  AdminCancelBody,
  AdminSwapBody,
  AssignTransactionBody,
  AssignTransactionDto,
  DismissSuspectBody,
  DismissSuspectDto,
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
  suspects: ['admin', 'orders', 'suspects'] as const,
  backlog: ['admin', 'orders', 'backlog'] as const,
};

/** Hỏi lại database định kỳ, phòng khi Realtime rớt (PLAN mục 15.7). */
const POLL_INTERVAL_MS = 20 * 1000;
/** Huy hiệu ở thanh bên: mọi trang admin đều thấy nên hỏi thưa hơn. */
const BACKLOG_POLL_INTERVAL_MS = 60 * 1000;
/** Một lần tiền về sinh vài thay đổi liền nhau (giao dịch, đơn, dòng hoàn): gộp lại tải một lần. */
const REALTIME_DEBOUNCE_MS = 300;
/** Bảng trang vận hành nghe Realtime (admin thấy mọi dòng nhờ RLS). */
const ADMIN_ORDERS_TABLES = [
  { table: 'orders' },
  { table: 'refunds' },
  { table: 'bank_transactions' },
  { table: 'bank_transaction_suspects' },
] as const;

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

/** Giao dịch nghi trùng chưa xử lý (migration 013, 014), hiện ở tab Giao dịch chưa khớp. */
export function useSuspectTransactions() {
  return useQuery({
    queryKey: adminOrdersKeys.suspects,
    queryFn: fetchSuspectTransactions,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/**
 * Số việc còn tồn (cần hoàn + giao dịch chưa khớp + nghi trùng) cho huy hiệu cạnh mục "Đơn hàng".
 */
export function useBacklogCount() {
  return useQuery({
    queryKey: adminOrdersKeys.backlog,
    queryFn: fetchBacklogCounts,
    select: backlogCount,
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

    const stopWatching = watchTableChanges(
      // Tên kênh riêng cho mỗi lần mở: Realtime trả lại kênh cũ nếu trùng tên, mà kênh cũ có thể
      // đang được gỡ (StrictMode, rời trang rồi vào lại ngay).
      `admin-orders-${crypto.randomUUID()}`,
      ADMIN_ORDERS_TABLES,
      refresh,
      (live) => {
        setIsLive(live);
        // Vừa nối lại sau khi rớt: có thể đã lỡ thay đổi nên tải lại một lần.
        if (live) refresh();
      },
    );

    return () => {
      window.clearTimeout(timer);
      setIsLive(false);
      stopWatching();
    };
  }, [queryClient]);

  return isLive;
}

export interface AdminCancelInput extends AdminCancelBody {
  orderId: string;
}

export interface AdminSwapInput {
  orderId: string;
  body: AdminSwapBody;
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

/** Đổi món trên một dòng của đơn (Phase 11): tiền đơn giữ nguyên, người đặt được báo. */
export function useAdminSwapOrderItem() {
  return useAdminWrite(({ orderId, body }: AdminSwapInput, token) =>
    postApi<OrderDto>(`/admin/orders/${encodeURIComponent(orderId)}/swap`, token, body),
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

export interface AcceptSuspectInput extends AcceptSuspectBody {
  sepayId: number;
}

/** "Ghi nhận" giao dịch nghi trùng: đúng là khoản khác → ghi như giao dịch thường. Lý do bắt buộc. */
export function useAcceptSuspect() {
  return useAdminWrite(({ sepayId, note }: AcceptSuspectInput, token) =>
    postApi<AcceptSuspectDto>(`/admin/suspects/${sepayId}/accept`, token, { note }),
  );
}

export interface DismissSuspectInput extends DismissSuspectBody {
  sepayId: number;
}

/** "Bỏ qua" giao dịch nghi trùng: đúng là trùng, lý do bắt buộc. */
export function useDismissSuspect() {
  return useAdminWrite(({ sepayId, note }: DismissSuspectInput, token) =>
    postApi<DismissSuspectDto>(`/admin/suspects/${sepayId}/dismiss`, token, { note }),
  );
}

/** "Đã hoàn": đánh dấu dòng hoàn đã chuyển xong. */
export function useMarkRefundDone() {
  return useAdminWrite((refundId: number, token) =>
    postApi<RefundDto>(`/admin/refunds/${refundId}/done`, token),
  );
}
