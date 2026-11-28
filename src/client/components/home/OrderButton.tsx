import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import type { HomePhase } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';

/** `panel`: cột phải desktop; `sheet`: Sheet mobile; `bar`: thanh dưới cùng mobile (nền mực). */
export type OrderButtonPlace = 'panel' | 'sheet' | 'bar';

interface OrderButtonProps {
  place: OrderButtonPlace;
  phase: HomePhase | null;
  isEmpty: boolean;
  isSubmitting: boolean;
  onSubmit: () => void;
}

const CLOSED_LABEL: Readonly<Record<OrderButtonPlace, string>> = {
  panel: 'Đã chốt mâm, hẹn mai nhé!',
  sheet: 'Hẹn mai nhé!',
  bar: 'Hẹn mai nhé!',
};

const PLACE_CLASS: Readonly<Record<OrderButtonPlace, string>> = {
  panel: 'w-full',
  sheet: 'h-[50px] px-[18px] text-[17px]',
  // Trên nền mực: viền giấy; lúc khoá thì chữ sáng cho đủ tương phản.
  bar: 'h-[52px] rounded-2xl border-2 border-paper-raised px-4 text-lg shadow-none disabled:not-data-busy:text-paper-deep max-[359px]:px-3 max-[359px]:text-base',
};

function lockedLabel(place: OrderButtonPlace, phase: HomePhase | null): string | null {
  if (phase === 'closed') return CLOSED_LABEL[place];
  if (phase === 'shop-closed') return place === 'panel' ? 'Hôm nay quán nghỉ' : 'Quán nghỉ';
  if (phase === 'none') return 'Chưa có mâm';
  return null;
}

/**
 * Nút "Đặt cơm thôi!" (NinhBinh, ThongBao). Khoá khi mâm trống, mâm không mở, hoặc đang gửi
 * ("Đang dọn mâm…", PLAN mục 15.10). Mâm đã chốt thì đổi chữ thành "hẹn mai nhé!".
 */
export function OrderButton({ place, phase, isEmpty, isSubmitting, onSubmit }: OrderButtonProps) {
  const locked = lockedLabel(place, phase);
  return (
    <Button
      size={place === 'panel' ? 'lg' : 'md'}
      disabled={locked !== null || isEmpty}
      isBusy={isSubmitting}
      busyLabel="Đang dọn mâm…"
      onClick={onSubmit}
      className={cn(PLACE_CLASS[place], locked && place === 'panel' && 'text-[19px]')}
    >
      {locked ?? 'Đặt cơm thôi!'}
      {!locked && place === 'panel' && (
        <Icon name="arrowRight" strokeWidth={2.6} className="size-[22px]" />
      )}
    </Button>
  );
}
