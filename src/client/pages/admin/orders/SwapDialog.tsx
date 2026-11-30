import { useId, useState, type FormEvent } from 'react';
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
import { Input } from '@client/components/ui/input';
import { Label } from '@client/components/ui/label';
import { Stepper } from '@client/components/ui/stepper';
import { useAdminSwapOrderItem } from '@client/hooks/admin/useAdminOrders';
import type { BoardLine, BoardOrder } from '@client/lib/admin/orders-board';
import { describeError } from '@client/lib/describe-error';
import { showToast } from '@client/lib/toast';
import { adminSwapBodySchema, MAX_ADMIN_NOTE_LENGTH } from '@shared/admin-operations';
import { LinePicker, TargetPicker } from './SwapFields';
import { DEFAULT_SWAP_NOTE, swapBody, swapSummary, type SwapChoice } from './swap-view';
import type { RowDialog } from './useRowDialog';

type SwapMutation = ReturnType<typeof useAdminSwapOrderItem>;

interface SwapFormProps {
  order: BoardOrder;
  menuDate: string;
  swap: SwapMutation;
  onDone: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}

/** Ruột hộp, tạo mới cho mỗi đơn (`key`): chọn dòng, số suất, món thay, lời nhắn. */
function SwapForm({ order, menuDate, swap, onDone, onDirtyChange }: SwapFormProps) {
  const [lineId, setLineId] = useState(order.lines[0]?.id ?? 0);
  // Đơn vừa đổi ở nơi khác (danh sách tự tải lại) mà dòng đang chọn không còn: lấy dòng đầu.
  const line = order.lines.find((candidate) => candidate.id === lineId) ?? order.lines[0];
  const [qty, setQty] = useState(line?.qty ?? 1);
  const [choice, setChoice] = useState<SwapChoice | null>(null);
  const [note, setNote] = useState(DEFAULT_SWAP_NOTE);
  const [error, setError] = useState<string | null>(null);
  const noteId = useId();
  const errorId = useId();

  if (!line) return null;
  // Dòng vừa bớt suất (đổi ở nơi khác): không gửi quá số suất còn lại của dòng.
  const swapQty = Math.min(qty, line.qty);
  const markDirty = () => onDirtyChange(true);

  function selectLine(next: BoardLine): void {
    setLineId(next.id);
    setQty(next.qty);
    // Món thay đang chọn chính là món của dòng mới thì bỏ chọn (không đổi sang chính nó).
    if (choice?.kind === 'menu' && choice.menuItemId === next.menuItemId) setChoice(null);
    setError(null);
    markDirty();
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!line) return;
    if (!choice) {
      setError('Chọn món thay nhé.');
      return;
    }
    const parsed = adminSwapBodySchema.safeParse(swapBody(line, swapQty, choice, note));
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Thông tin đổi món chưa đúng.');
      return;
    }
    setError(null);
    try {
      await swap.mutateAsync({ orderId: order.id, body: parsed.data });
      showToast({
        kind: 'success',
        icon: 'undo',
        title: `Đã đổi món cho ${order.customerName}`,
        description: `${line.dishName} ×${swapQty} → ${choice.name} ×${swapQty}. Người đặt sẽ thấy lời nhắn.`,
      });
      onDone();
    } catch (swapError) {
      setError(describeError(swapError));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3.5">
      <DialogHeader>
        <IconBadge icon="undo" tone="lua" />
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogTitle>Đổi món cho {order.customerName}</DialogTitle>
      <DialogDescription>
        Đơn {order.code}. Quán hết món thì đổi sang món khác: tiền đơn giữ nguyên, người đặt sẽ thấy
        lời nhắn.
      </DialogDescription>
      <LinePicker lines={order.lines} selectedId={line.id} onSelect={selectLine} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13.5px] font-bold">Đổi mấy suất</span>
        <Stepper
          value={swapQty}
          min={1}
          max={line.qty}
          itemName={line.dishName}
          onChange={(next) => {
            setQty(next);
            markDirty();
          }}
        />
      </div>
      <TargetPicker
        menuDate={menuDate}
        line={line}
        choice={choice}
        onChoose={(next) => {
          setChoice(next);
          setError(null);
          markDirty();
        }}
      />
      <div className="flex flex-col gap-1">
        <Label htmlFor={noteId} className="text-[13.5px]">
          Lời nhắn cho người đặt
        </Label>
        <Input
          id={noteId}
          value={note}
          maxLength={MAX_ADMIN_NOTE_LENGTH}
          onChange={(event) => {
            setNote(event.target.value);
            markDirty();
          }}
        />
      </div>
      <p
        aria-live="polite"
        className="m-0 rounded-lg border-2 border-ink bg-lua-bg px-3 py-2 text-sm font-semibold text-lua-ink"
      >
        {swapSummary(line, swapQty, choice, order.total)}
      </p>
      {error && (
        <p
          id={errorId}
          role="alert"
          className="m-0 rounded-lg border-2 border-son bg-danger-bg px-3 py-2 text-sm font-semibold text-danger-ink"
        >
          {error}
        </p>
      )}
      <DialogFooter>
        <DialogClose disabled={swap.isPending} render={<Button variant="outline" />}>
          Để sau
        </DialogClose>
        <Button type="submit" isBusy={swap.isPending} busyLabel="Đang đổi…">
          Đổi món
        </Button>
      </DialogFooter>
    </form>
  );
}

interface SwapDialogProps {
  dialog: RowDialog<BoardOrder>;
  /** Ngày của mâm đang xem ("YYYY-MM-DD"): lấy món của thực đơn ngày đó để đổi sang. */
  menuDate: string;
}

/** "Đổi món" ở tab Phát cơm (Phase 11): admin đổi món khi quán báo hết, người đặt chỉ được báo. */
export function SwapDialog({ dialog, menuDate }: SwapDialogProps) {
  const swap = useAdminSwapOrderItem();
  const [isDirty, setIsDirty] = useState(false);
  const isPending = swap.isPending;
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
      <DialogContent finalFocus={dialog.focusAfterClose} className="max-w-[480px]">
        {dialog.item && (
          <SwapForm
            key={dialog.item.id}
            order={dialog.item}
            menuDate={menuDate}
            swap={swap}
            onDone={() => dialog.setOpen(false)}
            onDirtyChange={setIsDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
