import { useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import {
  MobilePayHeader,
  NoAccountNotice,
  CancelOrderDialog,
  OrderSummary,
  PaySteps,
} from '@client/components/order/PayExtras';
import { OrderShell } from '@client/components/order/OrderShell';
import { canCancelOrder, canReorder, orderHeadline } from '@client/components/order/payment-copy';
import { PaymentStatusBar, PaymentStatusCard } from '@client/components/order/PaymentStatus';
import { QrCard } from '@client/components/order/QrCard';
import { TransferDetails } from '@client/components/order/TransferDetails';
import { usePayPage, type PayPageModel } from '@client/components/order/usePayPage';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { useAccountName } from '@client/hooks/useAccountName';
import { describeError } from '@client/lib/describe-error';
import { HOME_PATH } from '@client/lib/login-intent';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { isAwaitingPayment, type PaymentPhase } from '@client/lib/payments/payment-view';
import { getGivenName } from '@client/lib/person-name';
import { OrderNotice, OrderSkeleton } from './OrderParts';

function PayHeading({ order }: { order: OrderView }) {
  const givenName = getGivenName(useAccountName());
  return (
    <div className="hidden flex-col gap-1 sm:flex">
      <span className="-rotate-2 self-start font-hand text-[28px] leading-none text-son">
        {givenName ? `gần xong rồi ${givenName} ơi,` : 'gần xong rồi,'}
      </span>
      <h1 className="m-0 font-display text-[56px] leading-[1.05] font-extrabold tracking-[-0.015em]">
        Quét mã để chốt mâm
      </h1>
      <p className="m-0 text-[17px] text-ink-soft">{orderHeadline(order)}</p>
    </div>
  );
}

function SettingsProblem({ model }: { model: PayPageModel }) {
  const { settingsQuery } = model;
  if (settingsQuery.isPending) {
    return <OrderSkeleton className="w-full flex-[1_1_420px] sm:max-w-[500px]" />;
  }
  if (settingsQuery.isError) {
    return (
      <div
        role="alert"
        className="flex w-full flex-[1_1_420px] flex-col items-start gap-3 rounded-[26px] border-[2.5px] border-son bg-danger-bg p-5 text-danger-ink sm:max-w-[500px]"
      >
        <p className="m-0 font-bold">Chưa tải được thông tin chuyển khoản</p>
        <p className="m-0 text-sm">{describeError(settingsQuery.error)}</p>
        <Button variant="outline" size="sm" onClick={() => void settingsQuery.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }
  return <NoAccountNotice />;
}

interface PayLayoutProps {
  model: PayPageModel;
  order: OrderView;
  phase: PaymentPhase;
}

function PayLayout({ model, order, phase }: PayLayoutProps) {
  const { now, due, account, qrUrl } = model;
  // Nội dung cần giữ nguyên khi chuyển (VietinBank có thêm SEVQR phía trước); chưa có thì mã đơn.
  const content = model.transferContent ?? order.code;
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const canCancel = canCancelOrder(order, phase, now);
  const status = {
    phase,
    code: content,
    paidAmount: order.paidAmount,
    due,
    canReorder: canReorder(order, phase, now),
    onReorder: model.reorder,
  };

  let qrColumn: ReactNode = null;
  if (phase !== 'cancelled') {
    qrColumn = qrUrl ? (
      <QrCard order={order} phase={phase} now={now} qrUrl={qrUrl} due={due} content={content} />
    ) : (
      <SettingsProblem model={model} />
    );
  }

  return (
    <OrderShell
      mobileHeader={
        <MobilePayHeader order={order} showTimer={isAwaitingPayment(phase)} now={now} />
      }
    >
      <main
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-3.5 px-3.5 pt-3.5 pb-4 outline-none sm:gap-7 sm:px-6 sm:pt-8 sm:pb-[72px]"
      >
        <Link
          to={HOME_PATH}
          className="hidden h-11 items-center gap-1.5 self-start font-bold text-ink no-underline sm:flex"
        >
          <Icon name="arrowLeft" className="size-[18px]" />
          Về mâm hôm nay
        </Link>
        <PayHeading order={order} />
        <div className="flex flex-wrap items-start gap-3.5 sm:gap-9">
          {qrColumn}
          <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-3.5 sm:gap-[22px]">
            <PaymentStatusCard {...status} />
            {account && isAwaitingPayment(phase) && (
              <TransferDetails account={account} content={content} due={due} />
            )}
            {isAwaitingPayment(phase) && <PaySteps />}
            <OrderSummary
              order={order}
              canCancel={canCancel}
              onCancel={() => setIsCancelOpen(true)}
              cancelButtonRef={cancelButtonRef}
            />
          </div>
        </div>
      </main>
      <PaymentStatusBar {...status} />
      <CancelOrderDialog
        // Tiền vừa về (chuyển thiếu) hay đơn vừa hết hạn trong lúc hộp đang mở: không còn là "đơn
        // chưa thanh toán" nữa nên đóng hộp, tránh hủy nhầm đơn đã có tiền.
        open={isCancelOpen && canCancel}
        onOpenChange={setIsCancelOpen}
        order={order}
        returnFocusRef={cancelButtonRef}
        fallbackFocusRef={mainRef}
      />
    </OrderShell>
  );
}

function PayFallback({ children }: { children: ReactNode }) {
  return (
    <OrderShell>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </OrderShell>
  );
}

/**
 * Trang thanh toán (`/orders/:orderId/pay`, PLAN mục 15.3, mockup ThanhToan và ThanhToanMobile):
 * mã QR theo số còn thiếu, thông tin chuyển khoản có nút "Chép", đồng hồ, trạng thái tự cập nhật.
 */
export function OrderPayPage() {
  const { orderId = '' } = useParams();
  const model = usePayPage(orderId);
  const { orderQuery, order, phase } = model;

  if (orderQuery.isPending) {
    return (
      <PayFallback>
        <OrderSkeleton />
      </PayFallback>
    );
  }
  if (orderQuery.isError && !order) {
    return (
      <PayFallback>
        <OrderNotice title="Ối, chưa mở được đơn">
          <p className="m-0 text-ink-soft">{describeError(orderQuery.error)}</p>
          <Button
            isBusy={orderQuery.isRefetching}
            busyLabel="Đang tải lại…"
            onClick={() => void orderQuery.refetch()}
          >
            Thử lại
          </Button>
        </OrderNotice>
      </PayFallback>
    );
  }
  if (!order || !phase) {
    return (
      <PayFallback>
        <OrderNotice title="Không tìm thấy đơn này">
          <p className="m-0 text-ink-soft">
            Có thể đường dẫn bị sai, hoặc đơn này không phải của bạn. Bạn quay về mâm hôm nay xem
            lại nhé.
          </p>
        </OrderNotice>
      </PayFallback>
    );
  }
  // Đủ tiền: usePayPage đang chuyển sang trang thành công.
  if (phase === 'paid') return <PayFallback>{<OrderSkeleton />}</PayFallback>;
  return <PayLayout model={model} order={order} phase={phase} />;
}
