import { useIgnoreTransaction } from '@client/hooks/admin/useAdminOrders';
import { isSimulatedSepayId, type UnmatchedTransaction } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { ignoreTransactionBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import { ReasonDialog, type ReasonCopy } from './ReasonDialog';
import type { RowDialog } from './useRowDialog';

interface IgnoreTransactionDialogProps {
  dialog: RowDialog<UnmatchedTransaction>;
}

function copyOf(transaction: UnmatchedTransaction): ReasonCopy {
  const label = `GD ${transaction.sepayId}`;
  return {
    icon: 'archive',
    tone: 'ink',
    title: `Bỏ qua ${label} · ${formatVnd(transaction.amount)}?`,
    description:
      'Giao dịch sẽ rời danh sách này: không gán vào đơn nào, không tạo yêu cầu hoàn. Nó vẫn được giữ trong hệ thống để đối soát sau.',
    noteLabel: 'Lý do bỏ qua',
    placeholder: 'VD: tiền giả lập lúc thử, lãi ngân hàng, chủ quán tự nạp',
    submitLabel: 'Bỏ qua',
    errorTitle: `Chưa bỏ qua được ${label}`,
    isSimulated: isSimulatedSepayId(transaction.sepayId),
  };
}

/** "Bỏ qua" một giao dịch chưa khớp (Baro duyệt): lý do bắt buộc, giao dịch vẫn còn để đối soát. */
export function IgnoreTransactionDialog({ dialog }: IgnoreTransactionDialogProps) {
  const ignoreTransaction = useIgnoreTransaction();
  return (
    <ReasonDialog
      dialog={dialog}
      keyOf={(transaction) => transaction.sepayId}
      copyOf={copyOf}
      schema={ignoreTransactionBodySchema}
      isPending={ignoreTransaction.isPending}
      onSubmit={async (transaction, note) => {
        await ignoreTransaction.mutateAsync({ sepayId: transaction.sepayId, note });
        showToast({
          kind: 'neutral',
          icon: 'archive',
          title: `Đã bỏ qua GD ${transaction.sepayId}`,
          description: 'Giao dịch vẫn được giữ lại để đối soát.',
        });
      }}
    />
  );
}
