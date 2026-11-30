import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageShell } from '@client/components/layout/PageShell';
import { CancelDialogs } from '@client/components/my-orders/CancelDialogs';
import { FilterTabs } from '@client/components/my-orders/FilterTabs';
import { MonthCard } from '@client/components/my-orders/MonthCard';
import { MY_ORDERS_TITLE_ID } from '@client/components/my-orders/my-orders-focus';
import {
  FILTER_PARAM,
  filterFromParam,
  hasLivePendingOrder,
  withFilterParam,
} from '@client/components/my-orders/my-orders-view';
import {
  MyOrdersError,
  MyOrdersList,
  MyOrdersSkeleton,
} from '@client/components/my-orders/MyOrdersList';
import { RefundAccountBanner } from '@client/components/my-orders/RefundAccountBanner';
import { RefundAccountPanel } from '@client/components/my-orders/RefundAccountPanel';
import { useCancelFlow } from '@client/components/my-orders/useCancelFlow';
import { useMyOrdersLive } from '@client/components/my-orders/useMyOrdersLive';
import { useAccountName } from '@client/hooks/useAccountName';
import { useMyOrders, useRefundAccount } from '@client/hooks/useMyOrders';
import { usePaymentSettings } from '@client/hooks/usePaymentSettings';
import { useReorder } from '@client/hooks/useReorder';
import {
  pendingRefundTotal,
  type MyOrder,
  type MyOrdersFilter,
} from '@client/lib/orders/my-orders';
import { getGivenName } from '@client/lib/person-name';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const NO_ORDERS: readonly MyOrder[] = [];

/**
 * Giờ hiện tại của trang: chạy từng giây khi còn đơn chờ thanh toán (nút "còn mm:ss"), còn lại
 * mỗi phút là đủ (qua giờ chốt thì nút "Hủy đơn" tự ẩn).
 */
function useOrdersNow(orders: readonly MyOrder[]): Date {
  const [now, setNow] = useState(() => new Date());
  const isLive = hasLivePendingOrder(orders, now);

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), isLive ? SECOND_MS : MINUTE_MS);
    return () => window.clearInterval(intervalId);
  }, [isLive]);

  return now;
}

function useFilterParam(): [MyOrdersFilter, (filter: MyOrdersFilter) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterFromParam(searchParams.get(FILTER_PARAM));
  const setFilter = (next: MyOrdersFilter) =>
    setSearchParams((current) => withFilterParam(current, next), { replace: true });
  return [filter, setFilter];
}

/** Trang "Đơn của tôi" (`/my-orders`, PLAN mục 15.5, mockup DonCuaToi, DonCuaToiMobile). */
export function MyOrdersPage() {
  const ordersQuery = useMyOrders();
  useMyOrdersLive();
  const accountQuery = useRefundAccount();
  const deliveryTime = usePaymentSettings().data?.deliveryTime ?? null;
  const givenName = getGivenName(useAccountName());
  const reorder = useReorder();
  const [filter, setFilter] = useFilterParam();
  const orders = ordersQuery.data ?? NO_ORDERS;
  const now = useOrdersNow(orders);
  const account = accountQuery.data ?? null;
  const cancelFlow = useCancelFlow(orders, async () => {
    const [freshOrders, freshAccount] = await Promise.all([
      ordersQuery.refetch(),
      accountQuery.refetch(),
    ]);
    return {
      ok: freshOrders.isSuccess && freshAccount.isSuccess,
      orders: freshOrders.data ?? NO_ORDERS,
      account: freshAccount.data ?? null,
    };
  });

  let list;
  if (ordersQuery.isPending) list = <MyOrdersSkeleton />;
  else if (ordersQuery.isError) {
    list = (
      <MyOrdersError
        error={ordersQuery.error}
        isRetrying={ordersQuery.isFetching}
        onRetry={() => void ordersQuery.refetch()}
      />
    );
  } else {
    list = (
      <MyOrdersList
        orders={orders}
        filter={filter}
        now={now}
        deliveryTime={deliveryTime}
        onShowAll={() => setFilter('all')}
        onCancel={cancelFlow.start}
        onReorder={reorder}
      />
    );
  }

  return (
    <PageShell>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-6 px-4 pt-3.5 pb-10 sm:px-6 sm:pt-10 sm:pb-[72px] lg:flex-row lg:items-start lg:gap-9">
        <section
          aria-labelledby={MY_ORDERS_TITLE_ID}
          className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-6"
        >
          <div className="flex flex-col sm:gap-0.5">
            <span className="font-hand text-[21px] leading-[1.1] text-nui sm:text-[26px] sm:leading-normal">
              các mâm {givenName ?? 'bạn'} đã đặt
            </span>
            <h1
              id={MY_ORDERS_TITLE_ID}
              tabIndex={-1}
              className="m-0 font-display text-[34px] leading-[1.1] font-extrabold outline-none sm:text-[52px] sm:leading-[1.05]"
            >
              Đơn của tôi
            </h1>
          </div>
          <FilterTabs value={filter} onChange={setFilter} />
          <RefundAccountBanner
            isVisible={accountQuery.isSuccess && account === null}
            pendingRefundAmount={pendingRefundTotal(orders)}
          />
          {list}
        </section>
        <aside
          aria-label="Tài khoản và tổng kết"
          className="flex min-w-0 flex-col gap-6 lg:w-[340px] lg:flex-none"
        >
          <RefundAccountPanel
            query={accountQuery}
            pendingRefundAmount={pendingRefundTotal(orders)}
            isLayoutReady={!ordersQuery.isPending}
          />
          {ordersQuery.isSuccess && <MonthCard orders={orders} now={now} givenName={givenName} />}
        </aside>
      </main>
      <CancelDialogs flow={cancelFlow} account={account} />
    </PageShell>
  );
}
