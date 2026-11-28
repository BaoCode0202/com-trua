import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@client/components/ui/button-variants';
import { IconBadge } from '@client/components/ui/icon-badge';
import { Skeleton } from '@client/components/ui/skeleton';
import { HOME_PATH } from '@client/lib/login-intent';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { orderStatusView, type OrderStatusTone } from './order-status';

// Các phần của trang thanh toán tạm (đơn vừa đặt): phiếu cơm, chip trạng thái, trạng thái thay thế.

const STATUS_TONE_CLASS: Readonly<Record<OrderStatusTone, string>> = {
  waiting: 'bg-nui-bg text-nui-dark',
  done: 'bg-nui text-paper-raised',
  expired: 'bg-danger-bg text-danger-ink',
  cancelled: 'bg-paper-deep text-ink-soft',
};

export function OrderStatusChip({ status }: Pick<OrderView, 'status'>) {
  const view = orderStatusView(status);
  return (
    <span
      className={cn(
        'rounded-full border-2 border-ink px-3 py-1 text-[13.5px] leading-snug font-extrabold',
        STATUS_TONE_CLASS[view.tone],
      )}
    >
      {view.label}
    </span>
  );
}

/** Phiếu cơm: từng món, phí dịch vụ (nếu có), tổng tiền. */
export function OrderReceipt({ order }: { order: OrderView }) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {order.lines.map((line) => (
          <li key={line.menuItemId} className="flex items-baseline gap-2.5">
            <span className="font-semibold">{line.dishName}</span>
            <span className="font-hand text-[21px] leading-none text-son-dark">x{line.qty}</span>
            <span
              aria-hidden="true"
              className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-line-dash"
            />
            <span className="font-bold whitespace-nowrap tabular-nums">
              {formatVnd(line.unitPrice * line.qty)}
            </span>
          </li>
        ))}
      </ul>
      {order.serviceFee > 0 && (
        <span className="flex items-baseline justify-between gap-3 text-[15px]">
          <span className="font-semibold text-ink-soft">Phí dịch vụ</span>
          <span className="font-bold tabular-nums">{formatVnd(order.serviceFee)}</span>
        </span>
      )}
      <div className="flex items-baseline justify-between gap-3 border-t-2 border-dashed border-line-dash pt-3">
        <span className="text-[15px] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
          Tổng cộng
        </span>
        <span className="font-display text-[32px] leading-none font-extrabold text-son tabular-nums">
          {formatVnd(order.total)}
        </span>
      </div>
      {order.note && <p className="m-0 font-hand text-xl text-ink-soft">Ghi chú: {order.note}</p>}
    </div>
  );
}

interface OrderNoticeProps {
  title: string;
  children: ReactNode;
}

/** Thẻ thay cho phiếu cơm khi không tải được hoặc không thấy đơn. */
export function OrderNotice({ title, children }: OrderNoticeProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-6xl border-[2.5px] border-ink bg-paper-raised p-6 shadow-2xl">
      <IconBadge icon="bowlSad" tone="lua-bg" size="md" />
      <h1 className="m-0 font-display text-[28px] leading-tight font-extrabold">{title}</h1>
      {children}
      <Link to={HOME_PATH} className={buttonVariants({ variant: 'outline', size: 'md' })}>
        Về mâm hôm nay
      </Link>
    </div>
  );
}

export function OrderSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col gap-4 rounded-6xl border-[2.5px] border-ink bg-paper-raised p-6 shadow-2xl"
    >
      <span className="sr-only">Đang mở đơn của bạn…</span>
      <Skeleton tone="raised" className="h-8 w-48" />
      <Skeleton tone="raised" className="h-4 w-full" />
      <Skeleton tone="raised" className="h-4 w-4/5" />
      <Skeleton tone="raised" className="mt-2 h-10 w-40" />
    </div>
  );
}
