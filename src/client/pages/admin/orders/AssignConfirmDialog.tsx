import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/components/ui/alert-dialog';
import { Icon } from '@client/components/ui/icon';
import { IconBadge } from '@client/components/ui/icon-badge';
import { useAssignTransaction } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import {
  assignResultMessage,
  isSimulatedSepayId,
  type OrderLookup,
  type UnmatchedTransaction,
} from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { formatVnd } from '@shared/money';
import { SimulatedChip } from './OrdersParts';
import { assignOrderSummary, assignToastKind, assignWarning, isTerminalError } from './orders-view';
import type { RowDialog } from './useRowDialog';

interface AssignConfirmDialogProps {
  dialog: RowDialog<UnmatchedTransaction>;
  /** Đơn vừa tra theo mã (null khi hộp chưa mở). */
  order: OrderLookup | null;
  onClosed: () => void;
}

/**
 * Hỏi lại trước khi gán (M4): gán là chuyển tiền vào đơn và không hoàn tác được, nên nói rõ đơn nào,
 * của ai, đã trả bao nhiêu, và cảnh báo khi tiền không trả cho đơn như mong đợi.
 */
export function AssignConfirmDialog({ dialog, order, onClosed }: AssignConfirmDialogProps) {
  const assign = useAssignTransaction();
  const transaction = dialog.item;
  const isPending = assign.isPending;

  async function confirm(): Promise<void> {
    if (!transaction || !order) return;
    try {
      const { result } = await assign.mutateAsync({
        sepayId: transaction.sepayId,
        orderCode: order.code,
      });
      dialog.setOpen(false);
      showToast({ kind: assignToastKind(result), title: assignResultMessage(result, order.code) });
    } catch (error) {
      showErrorToast(`Chưa gán được vào đơn ${order.code}`, error);
      if (isTerminalError(error)) dialog.setOpen(false);
    }
  }

  const warning = transaction && order ? assignWarning(transaction.amount, order) : null;
  return (
    <AlertDialog
      open={dialog.isOpen}
      onOpenChange={(open) => (isPending ? undefined : dialog.setOpen(open))}
      onOpenChangeComplete={(open) => {
        if (open) return;
        dialog.onClosed();
        onClosed();
      }}
    >
      <AlertDialogContent finalFocus={dialog.focusAfterClose}>
        {transaction && order && (
          <>
            <AlertDialogHeader>
              <IconBadge icon="receipt" tone="men-lam" />
              <AlertDialogCloseButton className="-mt-0.5 -mr-0.5" />
            </AlertDialogHeader>
            <AlertDialogTitle>
              Gán GD {transaction.sepayId} · {formatVnd(transaction.amount)} vào đơn {order.code}?
            </AlertDialogTitle>
            {isSimulatedSepayId(transaction.sepayId) && <SimulatedChip className="self-start" />}
            <AlertDialogDescription>
              {assignOrderSummary(order)}. Gán xong không hoàn tác được.
            </AlertDialogDescription>
            {warning && (
              <p className="m-0 flex items-start gap-2 rounded-lg border-2 border-ink bg-lua-bg px-3 py-2 text-sm font-semibold text-lua-ink">
                <Icon name="alert" className="mt-0.5 size-4 flex-none" />
                {warning}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isPending}>Thôi</AlertDialogCancel>
              <AlertDialogAction
                isBusy={isPending}
                busyLabel="Đang gán…"
                onClick={() => void confirm()}
              >
                Gán vào đơn
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
