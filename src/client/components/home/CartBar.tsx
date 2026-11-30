import { useState } from 'react';
import { MamIcon } from '@client/components/brand/MamIcon';
import type { PublicMenuItem } from '@client/lib/menu/home-menu';
import { formatVnd } from '@shared/money';
import type { CartCheckoutProps } from './CartPanel';
import { CART_BAR_BUTTON_ID } from './cart-focus';
import { CartSheet } from './CartSheet';
import { OrderButton } from './OrderButton';

interface CartBarProps extends CartCheckoutProps {
  items: readonly PublicMenuItem[];
  onQtyChange: (item: PublicMenuItem, qty: number) => void;
}

/**
 * Thanh "Mâm của bạn" dưới cùng màn hình ở mobile (NinhBinhMobile). Dính đáy màn hình trong lúc
 * cuộn danh sách món và dừng lại trên chân trang. Bấm phần bên trái để mở Sheet sửa mâm.
 */
export function CartBar(props: CartBarProps) {
  const { phase, cart, isSubmitting, onSubmit } = props;
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const isEmpty = cart.lines.length === 0;
  const total = formatVnd(cart.totals.total);
  const portions = cart.totals.portionCount;

  // Đặt từ trong Sheet thì đóng Sheet trước: hộp đăng nhập hay hộp thoại lỗi sẽ hiện thay.
  const submitFromSheet = () => {
    setIsSheetOpen(false);
    onSubmit();
  };

  return (
    <div className="sticky bottom-3.5 z-30 mx-3 mt-2 lg:hidden">
      <div className="flex items-center gap-3 rounded-5xl border-2 border-ink bg-ink p-2.5 pl-4 text-paper-raised shadow-lg shadow-nui max-[359px]:gap-2 max-[359px]:pl-3">
        <button
          id={CART_BAR_BUTTON_ID}
          type="button"
          aria-haspopup="dialog"
          onClick={() => setIsSheetOpen(true)}
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl text-left"
        >
          <MamIcon className="max-[359px]:hidden" />
          <span className="flex min-w-0 flex-col leading-[1.15]">
            <span className="truncate font-hand text-[17px] text-paper-deep">
              {isEmpty ? 'Mâm của bạn còn trống' : `Mâm của bạn · ${portions} suất`}
            </span>
            <span className="font-display text-2xl font-extrabold tabular-nums max-[359px]:text-xl">
              {total}
            </span>
            {/* Tên nút là chính chữ đang hiện (WCAG 2.5.3), thêm việc nút sẽ làm. */}
            <span className="sr-only">, xem chi tiết mâm</span>
          </span>
        </button>
        <OrderButton
          place="bar"
          phase={phase}
          isEmpty={isEmpty}
          isSubmitting={isSubmitting}
          onSubmit={onSubmit}
        />
      </div>
      <CartSheet
        {...props}
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        onSubmit={submitFromSheet}
      />
    </div>
  );
}
