import { Link } from 'react-router';
import { Button } from '@client/components/ui/button';
import { buttonVariants } from '@client/components/ui/button-variants';
import { SwapDetailNote } from '@client/components/order/SwapDetailNote';
import { Icon } from '@client/components/ui/icon';
import { formatCountdown } from '@client/lib/countdown';
import {
  canCancel,
  canContinuePayment,
  canReorder,
  displayStatus,
  refundChip,
  refundChipLabel,
  STATUS_LABELS,
  type MyOrder,
  type MyOrderDisplayStatus,
  type RefundChip as RefundChipData,
} from '@client/lib/orders/my-orders';
import { orderPayPath } from '@client/lib/orders/order-paths';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { orderTitleId } from './my-orders-focus';
import { orderMeta } from './my-orders-view';

export interface OrderCardActions {
  onCancel: (order: MyOrder, trigger: HTMLElement) => void;
  onReorder: (order: MyOrder) => void;
}

interface OrderCardProps extends OrderCardActions {
  order: MyOrder;
  now: Date;
  /** Giờ giao trong Cài đặt ("11:45"), null nếu chưa có. */
  deliveryTime: string | null;
}

// Màu chip trạng thái theo mockup DonCuaToi.
const STATUS_CLASS: Readonly<Record<MyOrderDisplayStatus, string>> = {
  pending: 'bg-lua-bg text-lua-ink',
  paid: 'bg-nui-bg text-nui-dark',
  delivered: 'bg-nui text-paper-raised',
  cancelled: 'bg-muted text-ink-soft',
  expired: 'bg-muted text-ink-soft',
};

function RefundChip({ chip }: { chip: RefundChipData }) {
  return (
    <span
      className={cn(
        'flex items-center gap-2 self-start rounded-md border-2 border-ink px-2.5 py-1 text-[13px] font-bold sm:mt-1 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-sm',
        chip.kind === 'pending' ? 'bg-lua-bg text-lua-ink' : 'bg-nui-bg text-nui-dark',
      )}
    >
      <Icon name="undo" className="hidden size-4 sm:block" />
      {refundChipLabel(chip, formatVnd)}
    </span>
  );
}

function OrderHeading({ order, now, deliveryTime }: OrderCardProps) {
  const status = displayStatus(order, now);
  const meta = orderMeta(order, now, deliveryTime);
  return (
    <div className="flex items-center justify-between gap-2 border-b-2 border-dashed border-line-dash px-3.5 py-2.5 sm:gap-3 sm:px-5 sm:py-3.5">
      <div className="flex min-w-0 flex-col leading-[1.2] sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3">
        <h3
          id={orderTitleId(order.id)}
          tabIndex={-1}
          className="m-0 font-display text-[17px] font-extrabold tracking-[0.05em] outline-none sm:text-xl sm:tracking-[0.06em]"
        >
          {order.code}
        </h3>
        <span className="text-[12.5px] text-ink-muted sm:text-[13.5px]">
          <span className="sm:hidden">{meta.short}</span>
          <span className="hidden sm:inline">{meta.full}</span>
        </span>
      </div>
      <span
        className={cn(
          'flex-none rounded-full border-2 border-ink px-2.5 py-[3px] text-[12.5px] leading-snug font-extrabold sm:px-3 sm:py-1 sm:text-[13.5px]',
          STATUS_CLASS[status],
        )}
      >
        {STATUS_LABELS[status]}
      </span>
    </div>
  );
}

function OrderFooter({ order, now, onCancel, onReorder }: OrderCardProps) {
  const status = displayStatus(order, now);
  const isMuted = status === 'cancelled' || status === 'expired';
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 pt-1 sm:gap-x-2.5 sm:pt-2">
      <span
        className={cn(
          'mr-auto font-display text-xl font-extrabold tabular-nums sm:text-2xl',
          isMuted ? 'text-ink-muted' : 'text-son',
        )}
      >
        {formatVnd(order.total)}
      </span>
      {canCancel(order, now) && (
        <Button
          variant="text"
          aria-label={`Hủy đơn ${order.code}`}
          className="px-2 text-sm sm:text-[15px]"
          onClick={(event) => onCancel(order, event.currentTarget)}
        >
          Hủy đơn
        </Button>
      )}
      {canReorder(order, now) && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Đặt lại mâm này (đơn ${order.code})`}
          className="rounded-lg border-2 px-3 font-body text-[13.5px] font-bold shadow-none sm:px-4 sm:text-[14.5px] sm:shadow-sm"
          onClick={() => onReorder(order)}
        >
          <span className="sm:hidden">Đặt lại</span>
          <span className="hidden sm:inline">Đặt lại mâm này</span>
        </Button>
      )}
      {canContinuePayment(order, now) && (
        <Link
          to={orderPayPath(order.id)}
          className={cn(
            buttonVariants({ variant: 'primary', size: 'md' }),
            'max-sm:mt-1 max-sm:w-full',
          )}
        >
          Thanh toán tiếp · còn {formatCountdown(order.paymentExpiresAt, now)}
          <Icon name="arrowRight" strokeWidth={2.6} className="hidden size-[18px] sm:block" />
        </Link>
      )}
    </div>
  );
}

/** Thẻ một đơn (mockup DonCuaToi): mã, giờ, trạng thái, món, ghi chú, hoàn tiền, tổng, nút. */
export function OrderCard(props: OrderCardProps) {
  const { order } = props;
  const chip = refundChip(order.refunds);
  return (
    <article
      aria-labelledby={orderTitleId(order.id)}
      className="overflow-hidden rounded-3xl border-2 border-ink bg-paper-raised shadow-md sm:rounded-5xl sm:border-[2.5px] sm:shadow-xl"
    >
      <OrderHeading {...props} />
      <div className="flex flex-col gap-1.5 px-3.5 pt-2.5 pb-3 sm:px-5 sm:pt-3.5 sm:pb-4">
        <ul className="m-0 flex list-none flex-wrap gap-x-3.5 gap-y-1 p-0 sm:gap-x-[18px] sm:gap-y-1.5">
          {order.lines.map((line) => (
            <li key={line.id} className="flex flex-col gap-0.5">
              <span className="flex items-baseline gap-1.5">
                <span className="font-semibold">{line.dishName}</span>
                <span className="font-hand text-[19px] leading-none text-son-dark sm:text-xl">
                  x{line.qty}
                </span>
              </span>
              <SwapDetailNote line={line} />
            </li>
          ))}
        </ul>
        {order.note && (
          <p className="m-0 text-[13px] break-words text-ink-muted sm:text-sm">
            Ghi chú: {order.note}
          </p>
        )}
        {chip && <RefundChip chip={chip} />}
        <OrderFooter {...props} />
      </div>
    </article>
  );
}
