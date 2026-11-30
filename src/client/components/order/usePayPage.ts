import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useNow } from '@client/hooks/useNow';
import { useOrderWatch } from '@client/hooks/useOrderWatch';
import { usePaymentSettings } from '@client/hooks/usePaymentSettings';
import { useReorder } from '@client/hooks/useReorder';
import { orderSuccessPath } from '@client/lib/orders/order-paths';
import type { OrderView } from '@client/lib/orders/orders-repository';
import type { PaymentAccount } from '@client/lib/payments/payment-account';
import { amountDue, paymentPhase, type PaymentPhase } from '@client/lib/payments/payment-view';
import { transferContent } from '@client/lib/payments/transfer-content';
import { vietQrUrl } from '@client/lib/payments/vietqr';
import { dismissToast, showToast } from '@client/lib/toast';
import { underpaidTitle } from './payment-copy';

/** Đồng hồ "còn mm:ss" nhảy từng giây; tới hạn là đổi sang "Hết hạn" ngay. */
const TICK_MS = 1000;
/** Cùng id: lần chuyển thiếu sau thay toast trước; đủ tiền thì gỡ đi trước khi sang trang thành công. */
const UNDERPAID_TOAST_ID = 'payment-underpaid';

export interface PayPageModel {
  orderQuery: ReturnType<typeof useOrderWatch>;
  settingsQuery: ReturnType<typeof usePaymentSettings>;
  order: OrderView | null;
  phase: PaymentPhase | null;
  now: Date;
  due: number;
  account: PaymentAccount | null;
  /** Ảnh VietQR với số còn phải chuyển; null khi chưa có đơn hoặc chưa có tài khoản nhận tiền. */
  qrUrl: string | null;
  /** Nội dung chuyển khoản cần giữ nguyên; null khi chưa có đơn hoặc chưa có tài khoản nhận tiền. */
  transferContent: string | null;
  reorder: () => void;
}

/** Mỗi lần tiền về thêm mà vẫn thiếu: toast "Mới nhận X, còn thiếu Y" (lần mở trang thì không). */
function useUnderpaidToast(order: OrderView | null, phase: PaymentPhase | null, due: number) {
  const lastPaidRef = useRef<number | null>(null);
  const paidAmount = order?.paidAmount ?? null;

  useEffect(() => {
    if (paidAmount === null) return;
    const previous = lastPaidRef.current;
    lastPaidRef.current = paidAmount;
    if (previous === null || paidAmount <= previous || phase !== 'underpaid') return;
    showToast({
      id: UNDERPAID_TOAST_ID,
      kind: 'warning',
      title: underpaidTitle(paidAmount, due),
      description: 'Mã QR đã đổi sang số còn thiếu, quét lại là xong.',
    });
  }, [paidAmount, phase, due]);
}

/**
 * Dữ liệu trang thanh toán (PLAN mục 11.3, 15.3): đơn tự cập nhật khi tiền về, trạng thái tính
 * theo giờ hiện tại, ảnh QR theo số còn thiếu. Đủ tiền thì sang trang thành công, không toast
 * (PLAN mục 15.9).
 */
export function usePayPage(orderId: string): PayPageModel {
  const orderQuery = useOrderWatch(orderId);
  const settingsQuery = usePaymentSettings();
  const now = useNow(TICK_MS);
  const navigate = useNavigate();
  const reorderOrder = useReorder();

  const order = orderQuery.data ?? null;
  const phase = order ? paymentPhase(order, now) : null;
  const due = order ? amountDue(order) : 0;
  const account = settingsQuery.data?.account ?? null;

  useUnderpaidToast(order, phase, due);
  useEffect(() => {
    if (phase !== 'paid') return;
    // "Còn thiếu" không còn đúng nữa; trang thành công tự nói là đã nhận tiền (PLAN mục 15.9).
    dismissToast(UNDERPAID_TOAST_ID);
    void navigate(orderSuccessPath(orderId), { replace: true });
  }, [navigate, orderId, phase]);

  // VietinBank cần thêm từ khoá SEVQR phía trước để SePay nhận được giao dịch (transfer-content.ts).
  const content = order && account ? transferContent(order.code, account.bankBin) : null;
  const qrUrl =
    order && account && content
      ? vietQrUrl({
          bankBin: account.bankBin,
          accountNo: account.accountNo,
          accountName: account.accountName,
          amount: due,
          content,
          // Khung vuông trên trang chỉ cần mã QR; thông tin chuyển khoản đã có dạng chữ bên cạnh.
          template: 'qr_only',
        })
      : null;

  return {
    orderQuery,
    settingsQuery,
    order,
    phase,
    now,
    due,
    account,
    qrUrl,
    /** Nội dung chuyển khoản cần giữ nguyên; null khi chưa có đơn hoặc chưa cài tài khoản. */
    transferContent: content,
    reorder: () => (order ? reorderOrder(order) : undefined),
  };
}
