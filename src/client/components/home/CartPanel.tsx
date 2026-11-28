import { MamIcon } from '@client/components/brand/MamIcon';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { CardBand } from '@client/components/ui/card';
import { Chip } from '@client/components/ui/chip';
import { Skeleton } from '@client/components/ui/skeleton';
import type { HomePhase, PublicMenu, PublicSettings } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import { formatVnClock } from '@shared/time';
import { CartFee, CartLineSummary, CartNoteField, CartTotal } from './CartParts';
import { CART_TITLE_ID } from './cart-focus';
import { cartReminder, portionsLabel } from './home-copy';
import { OrderButton } from './OrderButton';
import type { CartView } from './useCartView';

export interface CartCheckoutProps {
  phase: HomePhase | null;
  menu: PublicMenu | null;
  settings: PublicSettings | null;
  cart: CartView;
  isSubmitting: boolean;
  onSubmit: () => void;
}

interface CartPanelProps extends CartCheckoutProps {
  className?: string;
}

function CartPanelBody({ phase, menu, settings, cart, isSubmitting, onSubmit }: CartCheckoutProps) {
  if (!settings) {
    return (
      <div role="status" aria-busy="true" className="flex flex-col gap-3 pt-3">
        <span className="sr-only">Đang dọn mâm…</span>
        <Skeleton tone="raised" className="h-4 w-[90%]" />
        <Skeleton tone="raised" className="h-4 w-[70%]" />
        <Skeleton tone="raised" className="mt-4 h-[52px] rounded-xl" />
      </div>
    );
  }
  const isEmpty = cart.lines.length === 0;
  return (
    <>
      {isEmpty ? (
        <p className="m-0 font-hand text-xl text-ink-muted">
          {phase === 'open' ? 'Mâm còn trống, chọn món bên trái nhé.' : 'Mâm còn trống.'}
        </p>
      ) : (
        <CartLineSummary lines={cart.lines} />
      )}
      {phase === 'open' && <CartNoteField id="cart-note-panel" note={cart.note} />}
      <div className="flex flex-col gap-3 border-t-2 border-dashed border-line-dash pt-3.5">
        <CartFee totals={cart.totals} />
        <CartTotal totals={cart.totals} />
      </div>
      <OrderButton
        place="panel"
        phase={phase}
        isEmpty={isEmpty}
        isSubmitting={isSubmitting}
        onSubmit={onSubmit}
      />
      {menu && (
        <p className="m-0 text-[13.5px] leading-[1.55] text-ink-muted">
          {cartReminder(settings.paymentWindowMinutes, formatVnClock(menu.closesAt))}
        </p>
      )}
    </>
  );
}

/** "Mâm của bạn" cột phải từ 1024px (NinhBinh): dải xanh núi, sóng nước, món, ghi chú, tổng. */
export function CartPanel({ className, ...props }: CartPanelProps) {
  const maxQty = props.settings?.maxQtyPerOrder;
  return (
    <aside
      aria-labelledby={CART_TITLE_ID}
      className={cn('min-w-0 flex-[1_1_340px] lg:sticky lg:top-6', className)}
    >
      <div className="overflow-hidden rounded-6xl border-[2.5px] border-ink bg-paper-raised shadow-2xl">
        <CardBand className="px-5 py-4">
          <span className="flex items-center gap-2.5">
            <MamIcon />
            <h2
              id={CART_TITLE_ID}
              tabIndex={-1}
              className="m-0 font-display text-[26px] leading-[1.1] font-extrabold outline-none"
            >
              Mâm của bạn
            </h2>
          </span>
          {maxQty !== undefined && (
            <Chip tone="plain">{portionsLabel(props.cart.totals.portionCount, maxQty)}</Chip>
          )}
        </CardBand>
        <SongNuoc flipped base="raised" />
        <div className="flex flex-col gap-[18px] px-[22px] pt-1.5 pb-[22px]">
          <CartPanelBody {...props} />
        </div>
      </div>
    </aside>
  );
}
