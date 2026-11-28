import { Button } from '@client/components/ui/button';
import { IconBadge } from '@client/components/ui/icon-badge';
import { Skeleton } from '@client/components/ui/skeleton';
import { describeError } from '@client/lib/describe-error';
import {
  groupByDay,
  matchesFilter,
  type MyOrder,
  type MyOrdersDay,
  type MyOrdersFilter,
} from '@client/lib/orders/my-orders';
import { OrderCard, type OrderCardActions } from './OrderCard';
import { OrdersEmpty } from './OrdersEmpty';

interface MyOrdersListProps extends OrderCardActions {
  orders: readonly MyOrder[];
  filter: MyOrdersFilter;
  now: Date;
  deliveryTime: string | null;
  onShowAll: () => void;
}

interface DayGroupProps extends OrderCardActions {
  day: MyOrdersDay;
  now: Date;
  deliveryTime: string | null;
}

function DayGroup({ day, ...cardProps }: DayGroupProps) {
  const titleId = `day-${day.menuDate}`;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2.5 sm:gap-3.5">
      <h2
        id={titleId}
        className="m-0 mt-1 flex items-center gap-2.5 font-display text-lg leading-tight font-extrabold sm:mt-1.5 sm:gap-3 sm:text-[22px]"
      >
        <span>{day.label}</span>
        <span aria-hidden="true" className="flex-1 border-b-2 border-dashed border-line-dash" />
      </h2>
      {day.orders.map((order) => (
        <OrderCard key={order.id} order={order} {...cardProps} />
      ))}
    </section>
  );
}

/** Các đơn theo ngày của mâm (mới nhất trước), đã lọc; không còn đơn nào thì hiện trạng thái trống. */
export function MyOrdersList({ orders, filter, onShowAll, ...cardProps }: MyOrdersListProps) {
  const visible = orders.filter((order) => matchesFilter(order, filter, cardProps.now));
  if (visible.length === 0) {
    return <OrdersEmpty filter={filter} hasAnyOrder={orders.length > 0} onShowAll={onShowAll} />;
  }
  return (
    <>
      {groupByDay(visible, cardProps.now).map((day) => (
        <DayGroup key={day.menuDate} day={day} {...cardProps} />
      ))}
    </>
  );
}

const SKELETON_CARDS = ['first', 'second'] as const;

export function MyOrdersSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3.5">
      <span className="sr-only">Đang tải đơn của bạn…</span>
      <Skeleton className="mt-1.5 h-6 w-52" />
      {SKELETON_CARDS.map((key) => (
        <div
          key={key}
          className="flex flex-col gap-3 rounded-3xl border-2 border-ink bg-paper-raised p-4 shadow-md sm:rounded-5xl sm:border-[2.5px] sm:p-5 sm:shadow-xl"
        >
          <Skeleton tone="raised" className="h-6 w-36" />
          <Skeleton tone="raised" className="h-4 w-3/4" />
          <Skeleton tone="raised" className="h-7 w-28" />
        </div>
      ))}
    </div>
  );
}

interface MyOrdersErrorProps {
  error: unknown;
  isRetrying: boolean;
  onRetry: () => void;
}

export function MyOrdersError({ error, isRetrying, onRetry }: MyOrdersErrorProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-5xl border-[2.5px] border-ink bg-paper-raised p-5 shadow-xl sm:p-6">
      <IconBadge icon="bowlSad" tone="lua-bg" size="md" />
      <p role="alert" className="m-0 flex flex-col gap-1">
        <span className="font-display text-2xl leading-tight font-extrabold">
          Ối, chưa tải được đơn
        </span>
        <span className="text-ink-soft">{describeError(error)}</span>
      </p>
      <Button variant="outline" isBusy={isRetrying} busyLabel="Đang tải lại…" onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}
