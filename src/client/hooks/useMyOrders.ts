import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RefundAccount } from '@shared/refund-account';
import { fetchMyOrders } from '@client/lib/orders/my-orders-repository';
import { cancelOrder } from '@client/lib/orders/orders-api';
import {
  fetchRefundAccount,
  saveRefundAccount,
} from '@client/lib/refunds/refund-account-repository';
import { homeMenuKeys } from './useHomeMenu';
import { orderKeys } from './useOrders';
import { useSession } from './useSession';

export const myOrdersKeys = {
  // Nằm dưới tiền tố 'orders' để mọi chỗ làm mới đơn (đặt, hủy) cũng làm mới danh sách này.
  list: (userId: string | undefined) => [...orderKeys.all, 'mine', userId] as const,
  refundAccount: (userId: string | undefined) => ['refund-account', userId] as const,
};

function requireUserId(userId: string | undefined): string {
  if (!userId) throw new Error('Chưa đăng nhập nên chưa đọc được đơn.');
  return userId;
}

/** Còn đơn chờ thanh toán thì tải lại định kỳ: tiền có thể về từ điện thoại trong lúc trang mở. */
const PENDING_REFETCH_MS = 15 * 1000;

/** Danh sách "Đơn của tôi" (mới nhất trước). */
export function useMyOrders() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: myOrdersKeys.list(userId),
    queryFn: () => fetchMyOrders(requireUserId(userId)),
    enabled: userId !== undefined,
    refetchInterval: (query) =>
      query.state.data?.some((order) => order.status === 'pending_payment')
        ? PENDING_REFETCH_MS
        : false,
  });
}

/** Tài khoản nhận hoàn đã lưu trong hồ sơ; `data` = null khi chưa lưu. */
export function useRefundAccount() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: myOrdersKeys.refundAccount(userId),
    queryFn: () => fetchRefundAccount(requireUserId(userId)),
    enabled: userId !== undefined,
  });
}

export function useSaveRefundAccount() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  return useMutation({
    mutationFn: (account: RefundAccount) => saveRefundAccount(requireUserId(userId), account),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: myOrdersKeys.refundAccount(userId) }),
  });
}

export interface CancelWithRefundInput {
  orderId: string;
  /** Có thì lưu vào hồ sơ TRƯỚC khi hủy: database chụp tài khoản từ hồ sơ khi tạo dòng hoàn. */
  account?: RefundAccount;
}

/**
 * Hủy đơn của mình (PLAN mục 15.5, cách A Baro chọn 28/11/2026): tài khoản nhập lúc hủy luôn được
 * lưu vào hồ sơ trước, rồi mới gọi hủy qua Worker. Lưu được mà hủy lỗi thì tài khoản vẫn còn.
 */
export function useCancelWithRefund() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const userId = session?.user.id;
  return useMutation({
    mutationFn: async ({ orderId, account }: CancelWithRefundInput) => {
      if (account) await saveRefundAccount(requireUserId(userId), account);
      return cancelOrder(orderId, session?.access_token);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
        queryClient.invalidateQueries({ queryKey: homeMenuKeys.all }),
        queryClient.invalidateQueries({ queryKey: myOrdersKeys.refundAccount(userId) }),
      ]),
  });
}
