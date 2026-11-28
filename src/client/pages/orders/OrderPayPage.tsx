import { useParams } from 'react-router';
import { PageShell } from '@client/components/layout/PageShell';
import { Button } from '@client/components/ui/button';
import { CardBand } from '@client/components/ui/card';
import { useNow } from '@client/hooks/useNow';
import { useOrder } from '@client/hooks/useOrders';
import { formatCountdown } from '@client/lib/countdown';
import { describeError } from '@client/lib/describe-error';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { formatVnClock } from '@shared/time';
import { isAwaitingPayment } from './order-status';
import { OrderNotice, OrderReceipt, OrderSkeleton, OrderStatusChip } from './OrderParts';

const COUNTDOWN_TICK_MS = 1000;

interface PaymentStateProps {
  order: OrderView;
  now: Date;
}

/** Hạn thanh toán và đồng hồ "còn mm:ss", hoặc một câu nói đơn đã xong/hết hạn/hủy. */
function PaymentState({ order, now }: PaymentStateProps) {
  const deadline = formatVnClock(order.paymentExpiresAt);
  if (isAwaitingPayment(order.status, order.paymentExpiresAt, now)) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border-2 border-ink bg-nui-bg px-4 py-3">
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-bold text-nui-dark">Giữ đơn tới {deadline}</span>
            <span className="font-hand text-lg text-ink-soft">chuyển khoản trước giờ này nhé</span>
          </span>
          <span
            role="timer"
            aria-label={`Còn ${formatCountdown(order.paymentExpiresAt, now)} để thanh toán`}
            className="font-display text-[34px] leading-none font-extrabold text-nui-dark tabular-nums"
          >
            còn {formatCountdown(order.paymentExpiresAt, now)}
          </span>
        </div>
        <p className="m-0 rounded-2xl border-2 border-dashed border-lua bg-lua-bg px-4 py-3 text-[14.5px] leading-normal text-lua-ink">
          Mã QR chuyển khoản sắp có ở đây rồi. Quá {deadline} mà đơn chưa được thanh toán thì suất
          sẽ được trả lại mâm cho mọi người.
        </p>
      </div>
    );
  }
  const message = {
    pending_payment: `Đơn đã quá hạn thanh toán lúc ${deadline}, suất được trả lại mâm cho mọi người.`,
    paid: 'Đã nhận đủ tiền, ngon lành! Cơm tới là có phần bạn.',
    expired: `Đơn đã hết hạn thanh toán lúc ${deadline}.`,
    cancelled: 'Đơn này đã hủy.',
  }[order.status];
  return <p className="m-0 font-semibold text-ink-soft">{message}</p>;
}

function OrderCard({ order, now }: PaymentStateProps) {
  return (
    <section
      aria-labelledby="order-title"
      className="overflow-hidden rounded-6xl border-[2.5px] border-ink bg-paper-raised shadow-2xl"
    >
      <CardBand className="flex-wrap px-5 py-4">
        <h1 id="order-title" className="m-0 font-display text-[26px] leading-tight font-extrabold">
          Đơn {order.code}
        </h1>
        <OrderStatusChip status={order.status} />
      </CardBand>
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <OrderReceipt order={order} />
        <PaymentState order={order} now={now} />
      </div>
    </section>
  );
}

/**
 * Trang thanh toán của một đơn (`/orders/:orderId/pay`). Bản tạm: hiện phiếu cơm, trạng thái và
 * hạn thanh toán; ảnh QR VietQR và tự chuyển trang khi tiền về sẽ thêm sau (PLAN mục 15.3).
 */
export function OrderPayPage() {
  const { orderId = '' } = useParams();
  const orderQuery = useOrder(orderId);
  const now = useNow(COUNTDOWN_TICK_MS);

  let content;
  if (orderQuery.isPending) content = <OrderSkeleton />;
  else if (orderQuery.isError) {
    content = (
      <OrderNotice title="Ối, chưa mở được đơn">
        <p className="m-0 text-ink-soft">{describeError(orderQuery.error)}</p>
        <Button
          variant="primary"
          isBusy={orderQuery.isRefetching}
          busyLabel="Đang tải lại…"
          onClick={() => void orderQuery.refetch()}
        >
          Thử lại
        </Button>
      </OrderNotice>
    );
  } else if (!orderQuery.data) {
    content = (
      <OrderNotice title="Không tìm thấy đơn này">
        <p className="m-0 text-ink-soft">
          Có thể đường dẫn bị sai, hoặc đơn này không phải của bạn. Bạn quay về mâm hôm nay xem lại
          nhé.
        </p>
      </OrderNotice>
    );
  } else content = <OrderCard order={orderQuery.data} now={now} />;

  return (
    <PageShell>
      <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {content}
      </main>
    </PageShell>
  );
}
