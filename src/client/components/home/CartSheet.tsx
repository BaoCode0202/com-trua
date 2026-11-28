import { Chip } from '@client/components/ui/chip';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@client/components/ui/sheet';
import type { PublicMenuItem } from '@client/lib/menu/home-menu';
import { formatVnd } from '@shared/money';
import { formatVnClock } from '@shared/time';
import type { CartCheckoutProps } from './CartPanel';
import { CartFee, CartLineEditor, CartNoteField } from './CartParts';
import { cartReminder, portionsLabel } from './home-copy';
import { OrderButton } from './OrderButton';

interface CartSheetProps extends CartCheckoutProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly PublicMenuItem[];
  onQtyChange: (item: PublicMenuItem, qty: number) => void;
}

/** "Mâm của bạn" trượt từ dưới lên ở mobile (ThongBao): sửa số suất, ghi chú, tổng, đặt. */
export function CartSheet(props: CartSheetProps) {
  const { open, onOpenChange, phase, menu, settings, cart, items } = props;
  const isEmpty = cart.lines.length === 0;
  const maxQtyPerOrder = settings?.maxQtyPerOrder ?? 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Mâm của bạn</SheetTitle>
          {settings && (
            <Chip tone="nui">{portionsLabel(cart.totals.portionCount, maxQtyPerOrder)}</Chip>
          )}
        </SheetHeader>
        {isEmpty ? (
          <p className="m-0 font-hand text-xl text-ink-muted">Mâm còn trống, chọn món nhé.</p>
        ) : (
          <CartLineEditor
            lines={cart.lines}
            items={items}
            maxQtyPerOrder={maxQtyPerOrder}
            onQtyChange={props.onQtyChange}
          />
        )}
        {phase === 'open' && <CartNoteField id="cart-note-sheet" note={cart.note} />}
        <CartFee totals={cart.totals} />
        <div className="flex items-center justify-between gap-2.5 pt-1">
          <span className="font-display text-[26px] font-extrabold text-son tabular-nums">
            <span className="sr-only">Tổng cộng </span>
            {formatVnd(cart.totals.total)}
          </span>
          <OrderButton
            place="sheet"
            phase={phase}
            isEmpty={isEmpty}
            isSubmitting={props.isSubmitting}
            onSubmit={props.onSubmit}
          />
        </div>
        {menu && settings && (
          <p className="m-0 text-[13px] leading-normal text-ink-muted">
            {cartReminder(settings.paymentWindowMinutes, formatVnClock(menu.closesAt))}
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
