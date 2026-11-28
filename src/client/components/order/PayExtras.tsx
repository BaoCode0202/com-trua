import type { RefObject } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { IconBadge } from '@client/components/ui/icon-badge';
import { useCancelOrder } from '@client/hooks/useOrders';
import { formatCountdown } from '@client/lib/countdown';
import { describeError } from '@client/lib/describe-error';
import { HOME_PATH } from '@client/lib/login-intent';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { showToast } from '@client/lib/toast';
import { linesSummary, portionTotal } from './payment-copy';

const STEPS = ['Mở app ngân hàng', 'Quét mã QR', 'Xác nhận chuyển'] as const;

/** Ba bước chuyển khoản (ThanhToan). */
export function PaySteps() {
  return (
    <ol className="m-0 hidden list-none grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] gap-3 p-0 sm:grid">
      {STEPS.map((step, index) => (
        <li
          key={step}
          className="flex items-center gap-2.5 rounded-2xl border-2 border-ink bg-paper-raised px-3.5 py-3"
        >
          <span className="flex size-8 flex-none items-center justify-center rounded-full bg-ink font-display font-extrabold text-paper-raised">
            {index + 1}
          </span>
          <span className="text-[14.5px] leading-[1.3] font-semibold">{step}</span>
        </li>
      ))}
    </ol>
  );
}

interface OrderSummaryProps {
  order: OrderView;
  canCancel: boolean;
  onCancel: () => void;
  cancelButtonRef: RefObject<HTMLButtonElement | null>;
}

/** "Mâm của bạn: …", ghi chú, và nút "Hủy đơn" (chỉ khi chưa nhận đồng nào và mâm còn mở). */
export function OrderSummary({ order, canCancel, onCancel, cancelButtonRef }: OrderSummaryProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-dashed border-line-dash bg-paper-raised/70 px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex min-w-0 flex-col gap-0.5 text-[14.5px]">
        <span>
          <strong>Mâm của bạn:</strong> {linesSummary(order.lines)}
        </span>
        {order.note && <span className="text-ink-muted">Ghi chú: {order.note}</span>}
      </div>
      {canCancel && (
        <Button ref={cancelButtonRef} variant="text" onClick={onCancel} className="text-[15px]">
          Hủy đơn
        </Button>
      )}
    </div>
  );
}

interface CancelOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: OrderView;
  returnFocusRef: RefObject<HTMLElement | null>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

/** "Hủy đơn CMxxxx?" (ThongBao): đơn chưa thanh toán, hủy xong suất trả lại mâm. */
export function CancelOrderDialog({ order, ...dialog }: CancelOrderDialogProps) {
  const cancelOrder = useCancelOrder();

  async function confirm(): Promise<void> {
    try {
      await cancelOrder.mutateAsync(order.id);
      dialog.onOpenChange(false);
      showToast({ kind: 'neutral', title: `Đã hủy đơn ${order.code}` });
    } catch (error) {
      showToast({ kind: 'error', title: 'Chưa hủy được đơn', description: describeError(error) });
    }
  }

  return (
    <ConfirmDialog
      {...dialog}
      icon="trash"
      tone="son"
      title={`Hủy đơn ${order.code}?`}
      description={`Đơn chưa thanh toán. Hủy xong, ${portionTotal(order.lines)} suất sẽ được trả lại mâm cho mọi người.`}
      cancelLabel="Giữ đơn"
      confirmLabel="Hủy đơn"
      busyLabel="Đang hủy…"
      isPending={cancelOrder.isPending}
      onConfirm={() => void confirm()}
    />
  );
}

/** Quán chưa điền tài khoản nhận tiền trong Cài đặt: không có QR, không có thông tin chuyển khoản. */
export function NoAccountNotice() {
  return (
    <section
      aria-labelledby="no-account-title"
      className="flex w-full min-w-0 flex-[1_1_420px] flex-col items-start gap-3 rounded-[26px] border-[2.5px] border-ink bg-paper-raised p-6 shadow-lg sm:max-w-[500px]"
    >
      <IconBadge icon="lock" tone="lua-bg" size="md" />
      <h2 id="no-account-title" className="m-0 font-display text-2xl leading-tight font-extrabold">
        Quán chưa cài tài khoản nhận tiền
      </h2>
      <p className="m-0 text-ink-soft">
        Mã QR sẽ hiện ở đây khi quán điền xong tài khoản. Đơn vẫn được giữ tới hết hạn; bạn nhắn
        kênh <strong className="text-ink">#com-trua</strong> để được hỗ trợ nhé.
      </p>
    </section>
  );
}

interface MobilePayHeaderProps {
  order: OrderView | null;
  showTimer: boolean;
  now: Date;
}

/** Header gọn ở mobile (ThanhToanMobile): nút quay lại, tiêu đề, đồng hồ. */
export function MobilePayHeader({ order, showTimer, now }: MobilePayHeaderProps) {
  return (
    <header className="flex h-[62px] items-center gap-1.5 border-b-[3px] border-ink bg-paper-raised pr-2.5 pl-1.5">
      <Link
        to={HOME_PATH}
        aria-label="Về mâm hôm nay"
        className="flex size-11 flex-none items-center justify-center rounded-full text-ink"
      >
        <Icon name="chevronLeft" strokeWidth={2.6} className="size-[22px]" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col leading-[1.1]">
        <h1 className="m-0 truncate font-display text-xl font-extrabold">Quét mã để chốt mâm</h1>
        {order && (
          <span className="text-[12.5px] text-ink-muted">
            Đơn {order.code} · {portionTotal(order.lines)} suất
          </span>
        )}
      </div>
      {order && showTimer && (
        <span className="flex flex-none items-center gap-1 rounded-full border-2 border-ink bg-nui px-2.5 py-1 text-[13px] font-extrabold text-paper-raised tabular-nums">
          <Icon name="clock" strokeWidth={2.6} className="size-3.5" />
          <span className="sr-only">còn </span>
          {formatCountdown(order.paymentExpiresAt, now)}
        </span>
      )}
    </header>
  );
}
