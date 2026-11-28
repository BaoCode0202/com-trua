import { useEffect, useState } from 'react';
import { RefundAccountFields } from '@client/components/my-orders/RefundAccountFields';
import { useRefundAccountForm } from '@client/components/my-orders/useRefundAccountForm';
import { Button } from '@client/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@client/components/ui/dialog';
import { IconBadge } from '@client/components/ui/icon-badge';
import { useRefundTransaction } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import { isSimulatedSepayId, type UnmatchedTransaction } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { manualRefundBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import type { RefundAccount } from '@shared/refund-account';
import { SimulatedChip } from './OrdersParts';
import { NoteField } from './NoteField';
import { isTerminalError, optionalNote } from './orders-view';
import type { RowDialog } from './useRowDialog';

type RefundMutation = ReturnType<typeof useRefundTransaction>;

interface ManualRefundFormProps {
  transaction: UnmatchedTransaction;
  refundTransaction: RefundMutation;
  onDone: () => void;
  /** Đã nhập gì đó: bấm ra nền không đóng hộp nữa. */
  onDirtyChange: (isDirty: boolean) => void;
}

/** Form tạo mới mỗi lần mở (`key`): ba ô tài khoản dùng lại của Phase 7, thêm ghi chú. */
function ManualRefundForm({
  transaction,
  refundTransaction,
  onDone,
  onDirtyChange,
}: ManualRefundFormProps) {
  const form = useRefundAccountForm(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const amount = formatVnd(transaction.amount);
  const isDirty = form.formState.isDirty || note.trim() !== '';

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  async function submit(account: RefundAccount): Promise<void> {
    const parsed = manualRefundBodySchema.safeParse({ ...account, note: optionalNote(note) });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? 'Ghi chú chưa hợp lệ');
      return;
    }
    setNoteError(null);
    try {
      await refundTransaction.mutateAsync({ sepayId: transaction.sepayId, body: parsed.data });
      showToast({
        kind: 'success',
        icon: 'undo',
        title: `Đã tạo yêu cầu hoàn ${amount}`,
        description: 'Khoản này giờ nằm ở tab "Cần hoàn tiền" kèm QR.',
      });
      onDone();
    } catch (error) {
      showErrorToast('Chưa tạo được yêu cầu hoàn', error);
      // Giao dịch đã được gán, hoàn hoặc bỏ qua ở nơi khác: đóng hộp (danh sách đã tải lại).
      if (isTerminalError(error)) onDone();
    }
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <IconBadge icon="undo" tone="lua" size="md" />
        <DialogTitle className="text-xl">Hoàn {amount} cho người chuyển</DialogTitle>
      </div>
      {isSimulatedSepayId(transaction.sepayId) && <SimulatedChip className="self-start" />}
      <DialogDescription className="text-sm">
        Nhập tài khoản của người đã chuyển khoản GD {transaction.sepayId}. Yêu cầu sẽ sang tab
        &quot;Cần hoàn tiền&quot; kèm QR để bạn chuyển trả.
      </DialogDescription>
      <RefundAccountFields form={form} idPrefix={`manual-refund-${transaction.sepayId}`} />
      <NoteField
        label="Ghi chú (không bắt buộc)"
        value={note}
        placeholder="VD: chị Hà chuyển nhầm, đã hỏi lại"
        error={noteError}
        onChange={setNote}
        className="min-h-[72px]"
      />
      <DialogFooter className="pt-0">
        <DialogClose
          disabled={refundTransaction.isPending}
          render={<Button variant="outline" className="text-[15px]" />}
        >
          Thôi
        </DialogClose>
        <Button
          type="submit"
          isBusy={refundTransaction.isPending}
          busyLabel="Đang tạo…"
          className="grow-[1.4] text-[15px]"
        >
          Tạo yêu cầu hoàn
        </Button>
      </DialogFooter>
    </form>
  );
}

interface ManualRefundDialogProps {
  dialog: RowDialog<UnmatchedTransaction>;
}

/** "Tạo yêu cầu hoàn" cho một giao dịch chưa khớp đơn nào (PLAN mục 15.7). */
export function ManualRefundDialog({ dialog }: ManualRefundDialogProps) {
  const refundTransaction = useRefundTransaction();
  const [isDirty, setIsDirty] = useState(false);
  const isPending = refundTransaction.isPending;
  return (
    <Dialog
      open={dialog.isOpen}
      disablePointerDismissal={isDirty || isPending}
      onOpenChange={(open) => (isPending ? undefined : dialog.setOpen(open))}
      onOpenChangeComplete={(open) => {
        if (open) return;
        setIsDirty(false);
        dialog.onClosed();
      }}
    >
      <DialogContent finalFocus={dialog.focusAfterClose} className="gap-2.5 p-[18px] pb-5">
        {dialog.item && (
          <ManualRefundForm
            key={dialog.item.sepayId}
            transaction={dialog.item}
            refundTransaction={refundTransaction}
            onDone={() => dialog.setOpen(false)}
            onDirtyChange={setIsDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
