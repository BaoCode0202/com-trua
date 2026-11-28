import { useState } from 'react';
import { useNavigate } from 'react-router';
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
import { Skeleton } from '@client/components/ui/skeleton';
import { useCancelOrder, usePendingOrder } from '@client/hooks/useOrders';
import { ApiError } from '@client/lib/api';
import { describeError } from '@client/lib/describe-error';
import { MY_ORDERS_PATH, orderPayPath } from '@client/lib/orders/order-paths';
import type { PendingOrderRef } from '@client/lib/orders/orders-repository';
import { showToast } from '@client/lib/toast';
import { ERROR_CODES } from '@shared/errors';
import { cartFocusTarget } from './cart-focus';

function needsRefundAccount(error: unknown): boolean {
  return error instanceof ApiError && error.code === ERROR_CODES.NEED_REFUND_ACCOUNT;
}

interface PendingOrderDialogProps {
  open: boolean;
  onClose: () => void;
}

interface PendingActionsProps {
  order: PendingOrderRef;
  isCancelling: boolean;
  onCancel: () => void;
  onPay: () => void;
}

/** "Hủy đơn cũ" (bên trái) và "Đi thanh toán" (bên phải, màu son). */
function PendingActions({ order, isCancelling, onCancel, onPay }: PendingActionsProps) {
  return (
    <>
      <DialogDescription>
        Đơn <strong className="text-ink">{order.code}</strong> đang chờ chuyển khoản. Thanh toán
        hoặc hủy đơn đó trước khi đặt mâm mới nhé.
      </DialogDescription>
      <DialogFooter>
        <Button variant="outline" isBusy={isCancelling} busyLabel="Đang hủy…" onClick={onCancel}>
          Hủy đơn cũ
        </Button>
        <Button disabled={isCancelling} onClick={onPay}>
          Đi thanh toán
        </Button>
      </DialogFooter>
    </>
  );
}

function NoPendingOrder({ error }: { error: unknown }) {
  return (
    <>
      <DialogDescription>
        {error
          ? describeError(error)
          : 'Không còn thấy đơn nào đang chờ nữa. Bạn bấm "Đặt cơm thôi!" lại nhé.'}
      </DialogDescription>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Đóng</DialogClose>
      </DialogFooter>
    </>
  );
}

function LoadingPendingOrder() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Đang tìm đơn đang chờ…</span>
      <Skeleton tone="raised" className="h-4 w-full" />
      <Skeleton tone="raised" className="h-4 w-2/3" />
    </div>
  );
}

/**
 * "Bạn còn một đơn chưa thanh toán" (ThongBao, PLAN mục 15.9). Hủy xong thì đóng hộp; trong lúc
 * hủy và lúc hộp đang đóng vẫn hiện đơn vừa hủy (danh sách đơn chờ tải lại sẽ trống).
 */
export function PendingOrderDialog({ open, onClose }: PendingOrderDialogProps) {
  const navigate = useNavigate();
  const pending = usePendingOrder(open);
  const cancelOrder = useCancelOrder();
  const [cancelled, setCancelled] = useState<PendingOrderRef | null>(null);
  const order = pending.data ?? cancelled;

  async function cancel(target: PendingOrderRef): Promise<void> {
    setCancelled(target);
    try {
      await cancelOrder.mutateAsync(target.id);
      showToast({ kind: 'neutral', title: `Đã hủy đơn ${target.code}` });
      onClose();
    } catch (error) {
      setCancelled(null);
      if (needsRefundAccount(error)) {
        // Đơn chờ đã chuyển một phần tiền: hủy ở "Đơn của tôi", nơi có form tài khoản nhận hoàn.
        onClose();
        showToast({
          kind: 'warning',
          title: `Đơn ${target.code} đã chuyển một phần tiền`,
          description: 'Hủy ở "Đơn của tôi" và để lại tài khoản để nhận lại tiền nhé.',
        });
        void navigate(MY_ORDERS_PATH);
        return;
      }
      showToast({ kind: 'error', title: describeError(error) });
    }
  }

  let body;
  if (order) {
    body = (
      <PendingActions
        order={order}
        isCancelling={cancelOrder.isPending}
        onCancel={() => void cancel(order)}
        onPay={() => {
          onClose();
          void navigate(orderPayPath(order.id));
        }}
      />
    );
    // Đang tải lại (VD mở lại hộp sau lần hủy trước, cache còn "không có đơn"): hiện đang tải,
    // không chớp câu "không còn đơn nào".
  } else if (pending.isPending || pending.isFetching) body = <LoadingPendingOrder />;
  else body = <NoPendingOrder error={pending.isError ? pending.error : null} />;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next || cancelOrder.isPending ? undefined : onClose())}
      onOpenChangeComplete={(isOpen) => (isOpen ? undefined : setCancelled(null))}
    >
      <DialogContent finalFocus={cartFocusTarget}>
        <DialogHeader>
          <IconBadge icon="clock" tone="men-lam" />
          <DialogCloseButton className="-mt-0.5 -mr-0.5" />
        </DialogHeader>
        <DialogTitle>Bạn còn một đơn chưa thanh toán</DialogTitle>
        {body}
      </DialogContent>
    </Dialog>
  );
}
