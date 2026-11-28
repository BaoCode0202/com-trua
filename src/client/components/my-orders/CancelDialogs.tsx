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
import { Button } from '@client/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@client/components/ui/dialog';
import { Icon } from '@client/components/ui/icon';
import { IconBadge } from '@client/components/ui/icon-badge';
import { refundOnCancel, type MyOrder } from '@client/lib/orders/my-orders';
import type { RefundAccount } from '@shared/refund-account';
import {
  refundCancelDescription,
  refundDialogTitle,
  serviceFeeNote,
  unpaidCancelDescription,
} from './my-orders-view';
import { RefundAccountFields } from './RefundAccountFields';
import { useRefundAccountForm } from './useRefundAccountForm';
import type { CancelFlowApi } from './useCancelFlow';

interface CancelDialogsProps {
  flow: CancelFlowApi;
  /** Tài khoản nhận hoàn đã lưu (điền sẵn form nếu có). */
  account: RefundAccount | null;
}

const BUSY_LABEL = 'Đang hủy…';

/** Câu giải thích của hộp hỏi: chưa trả thì nói số suất trả lại mâm, đã trả thì nói tiền về đâu. */
function confirmDescription(order: MyOrder, account: RefundAccount | null): string {
  if (!account || refundOnCancel(order) === 0) return unpaidCancelDescription(order);
  const feeNote = serviceFeeNote(order);
  const destination = refundCancelDescription(order, account);
  return feeNote ? `${destination} ${feeNote}` : destination;
}

/** "Hủy đơn CMxxxx?" (ThongBao) và bản có hoàn tiền khi đã lưu tài khoản. AlertDialog. */
function CancelConfirmDialog({ flow, account }: CancelDialogsProps) {
  const { order, isPending } = flow;
  const isRefund = flow.step === 'has-account';
  const isOpen = flow.isOpen && flow.step !== 'needs-account';

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => (next ? undefined : flow.close())}
      onOpenChangeComplete={(open) => (open ? undefined : flow.onClosed())}
    >
      <AlertDialogContent
        // Chuyển sang form tài khoản (database báo cần tài khoản): để hộp form giữ focus.
        finalFocus={() => (flow.isOpen ? false : flow.focusAfterClose())}
      >
        <AlertDialogHeader>
          <IconBadge icon={isRefund ? 'undo' : 'trash'} tone={isRefund ? 'lua' : 'son'} />
          <AlertDialogCloseButton className="-mt-0.5 -mr-0.5" />
        </AlertDialogHeader>
        <AlertDialogTitle>{order ? `Hủy đơn ${order.code}?` : 'Hủy đơn?'}</AlertDialogTitle>
        <AlertDialogDescription>
          {order && confirmDescription(order, isRefund ? account : null)}
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Giữ đơn</AlertDialogCancel>
          <AlertDialogAction isBusy={isPending} busyLabel={BUSY_LABEL} onClick={flow.confirm}>
            {isRefund ? 'Hủy & hoàn tiền' : 'Hủy đơn'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface RefundFormBodyProps {
  flow: CancelFlowApi;
  order: MyOrder;
  account: RefundAccount | null;
}

/** Ruột hộp hủy có form: tạo form mới mỗi lần mở để điền sẵn tài khoản mới nhất. */
function RefundFormBody({ flow, order, account }: RefundFormBodyProps) {
  const form = useRefundAccountForm(account);
  const feeNote = serviceFeeNote(order);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(flow.submitAccount)}
      className="flex flex-col gap-2.5"
    >
      <div className="flex items-center gap-3">
        <IconBadge icon="undo" tone="lua" size="md" />
        <DialogTitle className="text-xl">{refundDialogTitle(refundOnCancel(order))}</DialogTitle>
      </div>
      <DialogDescription className="text-sm">
        Cho mình xin tài khoản để hoàn tiền nhé.{feeNote && ` ${feeNote}`}
      </DialogDescription>
      <RefundAccountFields form={form} idPrefix="refund-cancel" />
      <p className="m-0 flex items-center gap-2 text-[13px] text-ink-muted">
        <Icon name="checkCircle" className="size-4 text-nui" />
        Tài khoản này được lưu lại cho lần sau.
      </p>
      <DialogFooter className="pt-0">
        <DialogClose
          disabled={flow.isPending}
          render={<Button variant="outline" className="text-[15px]" />}
        >
          Thôi, giữ đơn
        </DialogClose>
        <Button
          type="submit"
          isBusy={flow.isPending}
          busyLabel={BUSY_LABEL}
          className="grow-[1.2] text-[15px]"
        >
          Hủy &amp; hoàn tiền
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Hủy đơn đã trả khi chưa có tài khoản nhận hoàn (ThongBao, bỏ ô "Lưu cho lần sau"). Dialog. */
function CancelRefundFormDialog({ flow, account }: CancelDialogsProps) {
  const isOpen = flow.isOpen && flow.step === 'needs-account';
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => (next ? undefined : flow.close())}
      onOpenChangeComplete={(open) => (open ? undefined : flow.onClosed())}
    >
      <DialogContent className="gap-2.5 p-[18px] pb-5" finalFocus={flow.focusAfterClose}>
        {flow.order && <RefundFormBody flow={flow} order={flow.order} account={account} />}
      </DialogContent>
    </Dialog>
  );
}

/** Hai hộp của luồng hủy; chỉ một hộp mở tại một thời điểm, theo `flow.step`. */
export function CancelDialogs(props: CancelDialogsProps) {
  return (
    <>
      <CancelConfirmDialog {...props} />
      <CancelRefundFormDialog {...props} />
    </>
  );
}
