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
import { useAdminCancelOrder } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import type { BoardOrder } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { adminCancelBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import {
  adminCancelDescription,
  adminRefundAmount,
  isTerminalError,
  optionalNote,
} from './orders-view';
import { NoteField } from './NoteField';
import type { RowDialog } from './useRowDialog';

type CancelMutation = ReturnType<typeof useAdminCancelOrder>;

interface CancelBodyProps {
  order: BoardOrder;
  cancelOrder: CancelMutation;
  onDone: () => void;
  /** Đã gõ lý do: bấm ra nền không đóng hộp nữa. */
  onDirtyChange: (isDirty: boolean) => void;
}

/** Ruột hộp: mỗi đơn một bản mới (`key`) để ô lý do không mang chữ của đơn trước. */
function CancelBody({ order, cancelOrder, onDone, onDirtyChange }: CancelBodyProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = adminCancelBodySchema.safeParse({ note: optionalNote(note) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Lý do chưa hợp lệ');
      return;
    }
    setError(null);
    try {
      await cancelOrder.mutateAsync({ orderId: order.id, note: parsed.data.note });
      const refund = adminRefundAmount(order);
      showToast({
        kind: 'neutral',
        icon: 'trash',
        title: `Đã hủy đơn ${order.code}`,
        description: refund > 0 ? `${formatVnd(refund)} đã sang tab "Cần hoàn tiền".` : undefined,
      });
      onDone();
    } catch (cancelError) {
      showErrorToast(`Chưa hủy được đơn ${order.code}`, cancelError);
      // Đơn đã hủy hoặc hết hạn từ trước: thử lại vô ích, đóng hộp (danh sách đã tải lại).
      if (isTerminalError(cancelError)) onDone();
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <DialogHeader>
        <IconBadge icon="trash" tone="son" />
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogTitle>
        Hủy đơn {order.code} của {order.customerName}?
      </DialogTitle>
      <DialogDescription>{adminCancelDescription(order)}</DialogDescription>
      <NoteField
        label="Lý do (không bắt buộc)"
        value={note}
        placeholder="VD: quán báo hết món"
        error={error}
        // Lý do lưu vào đơn (cancel_note): người đặt đọc được đơn của mình nên cũng đọc được.
        hint="Người đặt có thể xem lý do này."
        onChange={(value) => {
          setNote(value);
          onDirtyChange(value.trim() !== '');
        }}
      />
      <DialogFooter>
        <DialogClose disabled={cancelOrder.isPending} render={<Button variant="outline" />}>
          Giữ đơn
        </DialogClose>
        <Button type="submit" isBusy={cancelOrder.isPending} busyLabel="Đang hủy…">
          Hủy đơn
        </Button>
      </DialogFooter>
    </form>
  );
}

interface AdminCancelDialogProps {
  dialog: RowDialog<BoardOrder>;
}

/** Admin hủy đơn bất kỳ (PLAN mục 15.7), kèm ô ghi chú lý do (bổ sung cho mockup). */
export function AdminCancelDialog({ dialog }: AdminCancelDialogProps) {
  const cancelOrder = useAdminCancelOrder();
  const [isDirty, setIsDirty] = useState(false);
  const isPending = cancelOrder.isPending;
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
          <CancelBody
            key={dialog.item.id}
            order={dialog.item}
            cancelOrder={cancelOrder}
            onDone={() => dialog.setOpen(false)}
            onDirtyChange={setIsDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
