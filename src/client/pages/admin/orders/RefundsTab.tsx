import type { RefObject } from 'react';
import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { useMarkRefundDone } from '@client/hooks/admin/useAdminOrders';
import { showErrorToast } from '@client/lib/admin/notify';
import type { PendingRefund } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { formatVnd } from '@shared/money';
import { TabEmpty } from './OrdersParts';
import { isTerminalError, refundDoneCopy, refundWho } from './orders-view';
import { RefundRow } from './RefundRow';
import { useRowDialog, type RowDialog } from './useRowDialog';

interface RefundsTabProps {
  refunds: PendingRefund[];
  fallbackRef: RefObject<HTMLElement | null>;
}

interface RefundDoneDialogProps {
  dialog: RowDialog<PendingRefund>;
  refund: PendingRefund;
}

/** "Đã chuyển xong 42.000đ cho Hà Phương?": chỉ ghi nhận, việc chuyển tiền admin tự làm. */
function RefundDoneDialog({ dialog, refund }: RefundDoneDialogProps) {
  const markRefundDone = useMarkRefundDone();
  const copy = refundDoneCopy(refund);

  async function confirm(): Promise<void> {
    try {
      await markRefundDone.mutateAsync(refund.id);
      dialog.setOpen(false);
      showToast(
        refund.isSimulated
          ? { kind: 'neutral', icon: 'trash', title: 'Đã dọn dòng hoàn giả lập' }
          : {
              kind: 'success',
              title: `Đã ghi nhận hoàn ${formatVnd(refund.amount)} cho ${refundWho(refund)}`,
            },
      );
    } catch (error) {
      showErrorToast('Chưa ghi nhận được khoản hoàn', error);
      // Dòng đã hoàn hoặc không còn: thử lại vô ích, đóng hộp (danh sách đã tải lại).
      if (isTerminalError(error)) dialog.setOpen(false);
    }
  }

  return (
    <ConfirmDialog
      open={dialog.isOpen}
      onOpenChange={dialog.setOpen}
      onClosed={dialog.onClosed}
      icon={refund.isSimulated ? 'trash' : 'checkCircle'}
      tone={refund.isSimulated ? 'son' : 'nui'}
      title={copy.title}
      description={copy.description}
      cancelLabel={refund.isSimulated ? 'Để sau' : 'Chưa chuyển'}
      confirmLabel={copy.confirmLabel}
      busyLabel="Đang lưu…"
      isPending={markRefundDone.isPending}
      onConfirm={() => void confirm()}
      returnFocusRef={dialog.triggerRef}
      fallbackFocusRef={dialog.fallbackRef}
    />
  );
}

/** Tab "Cần hoàn tiền": mọi khoản chưa chuyển, mọi ngày, cũ nhất trước (PLAN mục 15.7). */
export function RefundsTab({ refunds, fallbackRef }: RefundsTabProps) {
  const dialog = useRowDialog({ fallbackRef, items: refunds, idOf: (refund) => refund.id });
  return (
    <>
      {refunds.length === 0 ? (
        <TabEmpty
          icon="checkCircle"
          tone="nui"
          title="Không còn khoản nào phải hoàn"
          hint="Đơn bị hủy, tiền về muộn, chuyển trùng hay chuyển thừa sẽ hiện ở đây kèm QR để chuyển trả."
        />
      ) : (
        <ul aria-label="Khoản cần hoàn" className="m-0 list-none p-0">
          {refunds.map((refund) => (
            <RefundRow key={refund.id} refund={refund} onDone={dialog.openFor} />
          ))}
        </ul>
      )}
      {dialog.item && <RefundDoneDialog dialog={dialog} refund={dialog.item} />}
    </>
  );
}
