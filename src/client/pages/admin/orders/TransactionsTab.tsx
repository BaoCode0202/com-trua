import { useState, type RefObject } from 'react';
import type { OrderLookup, UnmatchedTransaction } from '@client/lib/admin/orders-board';
import { AssignConfirmDialog } from './AssignConfirmDialog';
import { IgnoreTransactionDialog } from './IgnoreTransactionDialog';
import { ManualRefundDialog } from './ManualRefundDialog';
import { TabEmpty } from './OrdersParts';
import { TransactionRow } from './TransactionRow';
import { useRowDialog } from './useRowDialog';

interface TransactionsTabProps {
  transactions: UnmatchedTransaction[];
  fallbackRef: RefObject<HTMLElement | null>;
}

const idOf = (transaction: UnmatchedTransaction) => transaction.sepayId;

/** Tab "Giao dịch chưa khớp": tiền vào không khớp đơn nào, mọi ngày, cũ nhất trước. */
export function TransactionsTab({ transactions, fallbackRef }: TransactionsTabProps) {
  const options = { fallbackRef, items: transactions, idOf };
  const assignDialog = useRowDialog(options);
  const refundDialog = useRowDialog(options);
  const ignoreDialog = useRowDialog(options);
  const [assignOrder, setAssignOrder] = useState<OrderLookup | null>(null);

  return (
    <>
      {transactions.length === 0 ? (
        <TabEmpty
          icon="checkCircle"
          tone="nui"
          title="Mọi giao dịch đều đã khớp đơn"
          hint="Tiền vào mà nội dung không có mã đơn sẽ hiện ở đây để bạn gán vào đơn, hoàn lại hoặc bỏ qua."
        />
      ) : (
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
