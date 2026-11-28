import { useState } from 'react';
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
import type { CheckoutDialog } from '@client/hooks/useCheckout';
import { formatVnd } from '@shared/money';
import { cartFocusTarget } from './cart-focus';
import type { CartView } from './useCartView';

type SoldOut = Extract<CheckoutDialog, { kind: 'sold-out' }>;

interface SoldOutDialogProps {
  /** null = đóng. */
  soldOut: SoldOut | null;
  /** Giỏ sau khi đã bỏ món vừa hết (useCheckout đã bỏ sẵn). */
  cart: CartView;
  onClose: () => void;
  /** "Đặt luôn": đóng hộp rồi đặt lại với mâm mới. */
  onOrderAgain: () => void;
}

/**
 * "Ối! <món> vừa hết suất" (ThongBao): món đã được bỏ khỏi mâm, hiện tổng mới. Mâm còn món thì
 * có nút "Đặt luôn"; mâm trống thì chỉ còn "Xem lại mâm".
 */
export function SoldOutDialog({ soldOut, cart, onClose, onOrderAgain }: SoldOutDialogProps) {
  // Giữ nội dung lần mở gần nhất để hộp không trống trơn trong lúc chạy hiệu ứng đóng.
  const [shown, setShown] = useState<SoldOut | null>(soldOut);
  if (soldOut && soldOut !== shown) setShown(soldOut);
  const isEmpty = cart.lines.length === 0;

  return (
    <Dialog open={soldOut !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent className="gap-3" finalFocus={cartFocusTarget}>
        <div className="flex items-center gap-3">
          <IconBadge icon="bowlSad" tone="lua-bg" />
          <span aria-hidden="true" className="-rotate-4 font-hand text-4xl leading-none text-son">
            Ối!
          </span>
        </div>
        <DialogTitle>{shown?.itemName} vừa hết suất</DialogTitle>
        <DialogDescription>
          Có người nhanh tay hơn mất rồi. Mâm của bạn đã bỏ {shown?.removedQty} suất{' '}
          {shown?.itemName}
          {isEmpty ? (
            ' và giờ đang trống.'
          ) : (
            <>
              , tổng mới là <strong className="text-ink">{formatVnd(cart.totals.total)}</strong>.
            </>
          )}
        </DialogDescription>
        <DialogFooter className="pt-2">
          <DialogClose render={<Button variant="outline" />}>Xem lại mâm</DialogClose>
          {!isEmpty && <Button onClick={onOrderAgain}>Đặt luôn</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
