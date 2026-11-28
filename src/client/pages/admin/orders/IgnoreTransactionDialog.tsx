import { useState, type FormEvent } from 'react';
import { Button } from '@client/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/components/ui/dialog';
import { IconBadge } from '@client/components/ui/icon-badge';
import { useIgnoreTransaction } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import { isSimulatedSepayId, type UnmatchedTransaction } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { ignoreTransactionBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import { NoteField } from './NoteField';
import { SimulatedChip } from './OrdersParts';
import { isTerminalError } from './orders-view';
import type { RowDialog } from './useRowDialog';

type IgnoreMutation = ReturnType<typeof useIgnoreTransaction>;

interface IgnoreFormProps {
  transaction: UnmatchedTransaction;
  ignoreTransaction: IgnoreMutation;
  onDone: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}

function IgnoreForm({ transaction, ignoreTransaction, onDone, onDirtyChange }: IgnoreFormProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const label = `GD ${transaction.sepayId}`;

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = ignoreTransactionBodySchema.safeParse({ note });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Ghi lý do bỏ qua giao dịch này');
      return;
    }
    setError(null);
    try {
      await ignoreTransaction.mutateAsync({ sepayId: transaction.sepayId, note: parsed.data.note });
      showToast({
        kind: 'neutral',
        icon: 'archive',
        title: `Đã bỏ qua ${label}`,
        description: 'Giao dịch vẫn được giữ lại để đối soát.',
      });
      onDone();
    } catch (ignoreError) {
      showErrorToast(`Chưa bỏ qua được ${label}`, ignoreError);
      // Giao dịch đã được gán, hoàn hoặc bỏ qua ở nơi khác: đóng hộp (danh sách đã tải lại).
      if (isTerminalError(ignoreError)) onDone();
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <DialogHeader>
        <IconBadge icon="archive" tone="ink" />
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogTitle>
        Bỏ qua {label} · {formatVnd(transaction.amount)}?
      </DialogTitle>
      {isSimulatedSepayId(transaction.sepayId) && <SimulatedChip className="self-start" />}
      <DialogDescription>
        Giao dịch sẽ rời danh sách này: không gán vào đơn nào, không tạo yêu cầu hoàn. Nó vẫn được
        giữ trong hệ thống để đối soát sau.
      </DialogDescription>
      <NoteField
        label="Lý do bỏ qua"
        value={note}
        isRequired
        placeholder="VD: tiền giả lập lúc thử, lãi ngân hàng, chủ quán tự nạp"
        error={error}
        onChange={(value) => {
          setNote(value);
          onDirtyChange(value.trim() !== '');
        }}
      />
      <DialogFooter>
        <DialogClose disabled={ignoreTransaction.isPending} render={<Button variant="outline" />}>
          Thôi
        </DialogClose>
        <Button type="submit" isBusy={ignoreTransaction.isPending} busyLabel="Đang lưu…">
          Bỏ qua
        </Button>
      </DialogFooter>
    </form>
  );
}

interface IgnoreTransactionDialogProps {
  dialog: RowDialog<UnmatchedTransaction>;
}

/** "Bỏ qua" một giao dịch chưa khớp (Baro duyệt): lý do bắt buộc, giao dịch vẫn còn để đối soát. */
export function IgnoreTransactionDialog({ dialog }: IgnoreTransactionDialogProps) {
  const ignoreTransaction = useIgnoreTransaction();
  const [isDirty, setIsDirty] = useState(false);
  const isPending = ignoreTransaction.isPending;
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
      <DialogContent finalFocus={dialog.focusAfterClose} className="max-w-[420px]">
        {dialog.item && (
          <IgnoreForm
            key={dialog.item.sepayId}
            transaction={dialog.item}
            ignoreTransaction={ignoreTransaction}
            onDone={() => dialog.setOpen(false)}
            onDirtyChange={setIsDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
