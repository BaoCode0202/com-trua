import { useRef, type RefObject } from 'react';
import { useSearchParams } from 'react-router';
import { ADMIN_MAIN_CLASS } from '@client/components/admin/admin-classes';
import {
  useAdminOrdersLive,
  useOrdersBoard,
  usePendingRefunds,
  useSuspectTransactions,
  useUnmatchedTransactions,
} from '@client/hooks/admin/useAdminOrders';
import { useNow } from '@client/hooks/useNow';
import { resolveMenuDate } from '@client/lib/admin/menu-view';
import { cn } from '@client/lib/utils';
import { vnDateOf } from '@shared/time';
import { DeliveryTab } from './DeliveryTab';
import { OrdersHeader } from './OrdersHeader';
import { QueryPanel } from './QueryPanel';
import { OrdersStats } from './OrdersStats';
import { OrdersTabs } from './OrdersTabs';
import {
  DATE_PARAM,
  TAB_PARAM,
  tabFromParam,
  withOrdersParams,
  type OrdersLocation,
  type OrdersTab,
} from './orders-view';
import { RefundsTab } from './RefundsTab';
import { ShopTab } from './ShopTab';
import { TransactionsTab } from './TransactionsTab';

/** Đồng hồ cho trạng thái nút "Cơm đã tới" và đơn chờ hết hạn ở tab Phát cơm. */
const CLOCK_TICK_MS = 30 * 1000;

function useOrdersLocation(today: string) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location: OrdersLocation = {
    date: resolveMenuDate(searchParams.get(DATE_PARAM), today),
    tab: tabFromParam(searchParams.get(TAB_PARAM)),
  };
  // Đổi ngày là một bước trong lịch sử (nút Back về ngày trước); đổi tab thì thay tại chỗ.
  const go = (next: Partial<OrdersLocation>) =>
    setSearchParams((current) => withOrdersParams(current, { ...location, ...next }, today), {
      replace: next.date === undefined,
    });
  return { ...location, go };
}

/** Trang /admin/orders (PLAN mục 15.7, mockup AdminDonHang). `?date=` và `?tab=` nằm trên URL. */
export function AdminOrdersPage() {
  const now = useNow(CLOCK_TICK_MS);
  const today = vnDateOf(now);
  const { date, tab, go } = useOrdersLocation(today);
  const isLive = useAdminOrdersLive();
  const boardQuery = useOrdersBoard(date);
  const refundsQuery = usePendingRefunds();
  const transactionsQuery = useUnmatchedTransactions();
  const suspectsQuery = useSuspectTransactions();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const transactionCount = transactionsQuery.data?.length;
  const counts = {
    refunds: refundsQuery.data?.length,
    // Tab "Giao dịch chưa khớp" gồm cả giao dịch nghi trùng đang chờ admin xem.
    transactions:
      transactionCount === undefined
        ? undefined
        : transactionCount + (suspectsQuery.data?.length ?? 0),
  };

  function renderPanel(active: OrdersTab, fallbackRef: RefObject<HTMLDivElement | null>) {
    switch (active) {
      case 'shop':
        return (
          <QueryPanel query={boardQuery}>
            {(board) => <ShopTab board={board} now={now} />}
          </QueryPanel>
        );
      case 'delivery':
        return (
          <QueryPanel query={boardQuery}>
            {(board) => <DeliveryTab board={board} now={now} fallbackRef={fallbackRef} />}
          </QueryPanel>
        );
      case 'refunds':
        return (
          <QueryPanel query={refundsQuery}>
            {(refunds) => <RefundsTab refunds={refunds} fallbackRef={fallbackRef} />}
          </QueryPanel>
        );
      case 'transactions':
        return (
          <QueryPanel query={transactionsQuery}>
            {(transactions) => (
              <TransactionsTab
                transactions={transactions}
                suspectsQuery={suspectsQuery}
                fallbackRef={fallbackRef}
              />
            )}
          </QueryPanel>
        );
    }
  }

  return (
    <>
      <OrdersHeader
        date={date}
        today={today}
        now={now}
        board={boardQuery.data}
        isLoading={boardQuery.isPending}
        isLive={isLive}
        onGoToDate={(nextDate) => go({ date: nextDate })}
        headingRef={headingRef}
      />
      <main className={cn(ADMIN_MAIN_CLASS, 'flex flex-col gap-5')}>
        <OrdersStats
          board={boardQuery.data}
          refunds={counts.refunds}
          transactions={counts.transactions}
        />
        <OrdersTabs
          tab={tab}
          counts={counts}
          onTabChange={(nextTab) => go({ tab: nextTab })}
          renderPanel={renderPanel}
        />
      </main>
    </>
  );
}
