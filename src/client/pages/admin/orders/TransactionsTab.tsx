import type { UseQueryResult } from '@tanstack/react-query';
import { useState, type RefObject } from 'react';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import type {
  OrderLookup,
  SuspectTransaction,
  UnmatchedTransaction,
} from '@client/lib/admin/orders-board';
import { AssignConfirmDialog } from './AssignConfirmDialog';
import { IgnoreTransactionDialog } from './IgnoreTransactionDialog';
import { ManualRefundDialog } from './ManualRefundDialog';
import { TabEmpty } from './OrdersParts';
import { SuspectsSection } from './SuspectsSection';
import { TransactionRow } from './TransactionRow';
import { useRowDialog } from './useRowDialog';

interface TransactionsTabProps {
  transactions: UnmatchedTransaction[];
  /** Giao dịch nghi trùng (Phase 9): một danh sách riêng ở đầu tab. */
  suspectsQuery: UseQueryResult<SuspectTransaction[]>;
  fallbackRef: RefObject<HTMLElement | null>;
}

const NO_SUSPECTS: SuspectTransaction[] = [];

const idOf = (transaction: UnmatchedTransaction) => transaction.sepayId;

/**
 * Tab "Giao dịch chưa khớp": giao dịch nghi trùng (nếu có) ở đầu, rồi tiền vào không khớp đơn nào,
 * mọi ngày, cũ nhất trước. Chỉ "trống" khi cả hai danh sách đều trống.
 */
export function TransactionsTab({
  transactions,
  suspectsQuery,
  fallbackRef,
}: TransactionsTabProps) {
  const suspects = suspectsQuery.data ?? NO_SUSPECTS;
  const isEmpty = transactions.length === 0 && suspectsQuery.isSuccess && suspects.length === 0;
  const options = { fallbackRef, items: transactions, idOf };
  const assignDialog = useRowDialog(options);
  const refundDialog = useRowDialog(options);
  const ignoreDialog = useRowDialog(options);
  const [assignOrder, setAssignOrder] = useState<OrderLookup | null>(null);

  return (
    <>
      {suspectsQuery.isError && !suspectsQuery.data && (
        <QueryErrorNotice
          title="Chưa tải được giao dịch nghi trùng"
          error={suspectsQuery.error}
          onRetry={() => void suspectsQuery.refetch()}
          isRetrying={suspectsQuery.isFetching}
          className="m-4"
        />
      )}
      <SuspectsSection suspects={suspects} fallbackRef={fallbackRef} />
      {isEmpty && (
        <TabEmpty
          icon="checkCircle"
          tone="nui"
          title="Mọi giao dịch đều đã khớp đơn"
          hint="Tiền vào mà nội dung không có mã đơn sẽ hiện ở đây để bạn gán vào đơn, hoàn lại hoặc bỏ qua."
        />
      )}
      {transactions.length > 0 && suspects.length > 0 && (
        <h2 className="m-0 px-4 pt-4 font-display text-lg leading-tight font-extrabold sm:px-[18px]">
          Chưa khớp đơn nào ({transactions.length})
        </h2>
      )}
      {transactions.length > 0 && (
        <ul aria-label="Giao dịch chưa khớp" className="m-0 list-none p-0">
          {transactions.map((transaction) => (
            <TransactionRow
              key={transaction.sepayId}
              transaction={transaction}
              onAssign={(target, order, trigger) => {
                setAssignOrder(order);
                assignDialog.openFor(target, trigger);
              }}
              onRefund={refundDialog.openFor}
              onIgnore={ignoreDialog.openFor}
            />
          ))}
        </ul>
      )}
      <AssignConfirmDialog
        dialog={assignDialog}
        order={assignOrder}
        onClosed={() => setAssignOrder(null)}
      />
      <ManualRefundDialog dialog={refundDialog} />
      <IgnoreTransactionDialog dialog={ignoreDialog} />
    </>
  );
}
