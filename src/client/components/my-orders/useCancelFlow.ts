import { useRef, useState } from 'react';
import { useCancelWithRefund } from '@client/hooks/useMyOrders';
import { ApiError } from '@client/lib/api';
import { describeError } from '@client/lib/describe-error';
import { canCancel, cancelFlow, type CancelFlow, type MyOrder } from '@client/lib/orders/my-orders';
import { showToast } from '@client/lib/toast';
import { ERROR_CODES, errorMessage } from '@shared/errors';
import type { RefundAccount } from '@shared/refund-account';
import { firstConnected, MY_ORDERS_TITLE_ID, orderTitleId } from './my-orders-focus';
import { cancelledToast } from './my-orders-view';

interface CancelState {
  order: MyOrder;
  step: CancelFlow;
  isOpen: boolean;
}

export interface CancelFlowApi {
  /** Bản mới nhất của đơn đang hủy (danh sách tải lại sau mỗi lần thử); null khi không có hộp. */
  order: MyOrder | null;
  step: CancelFlow | null;
  isOpen: boolean;
  isPending: boolean;
  start: (order: MyOrder, trigger: HTMLElement) => void;
  /** Hủy luôn: hộp "Hủy đơn CMxxxx?" và hộp hỏi lại khi đã có tài khoản. */
  confirm: () => void;
  /** Hủy kèm tài khoản vừa nhập (lưu vào hồ sơ trước, PLAN mục 15.5 cách A). */
  submitAccount: (account: RefundAccount) => Promise<void>;
  close: () => void;
  /** Hộp đã đóng hẳn (hết hiệu ứng): bỏ đơn đang giữ. */
  onClosed: () => void;
  /** Nút "Hủy đơn" nếu còn; hủy xong nút mất thì về mã đơn, đơn bị lọc mất thì về tiêu đề trang. */
  focusAfterClose: () => HTMLElement | null;
}

function isNeedRefundAccount(error: unknown): boolean {
  return error instanceof ApiError && error.code === ERROR_CODES.NEED_REFUND_ACCOUNT;
}

/** Dữ liệu mới nhất ngay trước khi mở hộp hủy; `ok` = false khi tải lại không được. */
export interface CancelFlowSnapshot {
  ok: boolean;
  orders: readonly MyOrder[];
  account: RefundAccount | null;
}

/**
 * Luồng "Hủy đơn" của trang Đơn của tôi: chọn hộp theo `cancelFlow`, gọi hủy, báo kết quả. Database
 * báo cần tài khoản (đơn vừa được trả tiền, hoặc tài khoản vừa bị xoá) thì chuyển sang form.
 */
export function useCancelFlow(
  orders: readonly MyOrder[],
  refresh: () => Promise<CancelFlowSnapshot>,
): CancelFlowApi {
  const [state, setState] = useState<CancelState | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const isPreparingRef = useRef(false);
  const cancel = useCancelWithRefund();
  const order = state ? (orders.find((item) => item.id === state.order.id) ?? state.order) : null;

  const close = () => setState((current) => current && { ...current, isOpen: false });

  async function run(target: MyOrder, refundAccount?: RefundAccount): Promise<void> {
    try {
      await cancel.mutateAsync({ orderId: target.id, account: refundAccount });
      const toast = cancelledToast(target);
      showToast({ kind: 'neutral', icon: toast.description ? 'undo' : 'trash', ...toast });
      close();
    } catch (error) {
      if (isNeedRefundAccount(error)) {
        setState((current) => current && { ...current, step: 'needs-account' });
        return;
      }
      // Lỗi từ bước hủy (ApiError) nghĩa là tài khoản đã lưu xong rồi mới hủy hỏng: nói rõ.
      const accountSaved = refundAccount !== undefined && error instanceof ApiError;
      showToast({
        kind: 'error',
        title: describeError(error),
        description: accountSaved ? 'Tài khoản nhận hoàn của bạn vẫn được lưu.' : undefined,
      });
      // Không hủy được nữa (VD vừa qua giờ chốt) thì đóng, bấm lại cũng vô ích. Lỗi khác (mất
      // mạng...) thì form giữ lại để thử lại; hộp hỏi thì đóng (danh sách đã tải lại).
      const isFinal = error instanceof ApiError && error.code === ERROR_CODES.NOT_CANCELLABLE;
      if (isFinal || !refundAccount) close();
    }
  }

  /**
   * Tải lại đơn và tài khoản rồi mới chọn hộp: đơn có thể vừa được trả tiền từ điện thoại (danh
   * sách đang hiện còn cũ), tài khoản có thể chưa tải xong. Không hủy được nữa thì báo luôn.
   */
  async function prepare(target: MyOrder): Promise<void> {
    if (isPreparingRef.current) return;
    isPreparingRef.current = true;
    try {
      const fresh = await refresh();
      if (!fresh.ok) {
        showToast({ kind: 'error', title: 'Chưa tải lại được đơn, bạn thử lại sau ít giây nhé.' });
        return;
      }
      const latest = fresh.orders.find((item) => item.id === target.id) ?? target;
      if (!canCancel(latest, new Date())) {
        showToast({ kind: 'error', title: errorMessage(ERROR_CODES.NOT_CANCELLABLE) });
        return;
      }
      setState({ order: latest, step: cancelFlow(latest, fresh.account !== null), isOpen: true });
    } finally {
      isPreparingRef.current = false;
    }
  }

  return {
    order,
    step: state?.step ?? null,
    isOpen: state?.isOpen ?? false,
    isPending: cancel.isPending,
    start: (target, trigger) => {
      triggerRef.current = trigger;
      void prepare(target);
    },
    confirm: () => {
      if (order) void run(order);
    },
    submitAccount: (refundAccount) => (order ? run(order, refundAccount) : Promise.resolve()),
    close: () => {
      if (!cancel.isPending) close();
    },
    onClosed: () => setState((current) => (current?.isOpen ? current : null)),
    focusAfterClose: () =>
      firstConnected(triggerRef.current, [
        ...(state ? [orderTitleId(state.order.id)] : []),
        MY_ORDERS_TITLE_ID,
      ]),
  };
}
