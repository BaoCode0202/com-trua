import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { Stepper } from '@client/components/ui/stepper';
import type { HomePhase } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import type { DishLayout } from './DishArt';

interface DishActionProps {
  name: string;
  layout: DishLayout;
  phase: HomePhase;
  isSoldOut: boolean;
  qty: number;
  /** Số suất tối đa chọn được (còn suất, và cả mâm không quá giới hạn mỗi đơn). */
  maxQty: number;
  onChoose: () => void;
  onQtyChange: (qty: number) => void;
}

const LOCKED_CLASS =
  'flex h-11 items-center rounded-full border-2 border-dashed border-ink-faint font-bold text-ink-muted';

/** Nút của thẻ món: "Chọn" → bộ cộng trừ; "Hết rồi" khi hết suất; "Đã chốt" khi mâm đã chốt. */
export function DishAction(props: DishActionProps) {
  const { name, layout, phase, isSoldOut, qty, maxQty, onChoose, onQtyChange } = props;
  const isCard = layout === 'card';
  const lockedSize = isCard ? 'px-4 text-sm' : 'px-3 text-[13px]';

  if (isSoldOut) {
    return (
      <Button variant="ink" size="pill" disabled className={cn('font-bold', lockedSize)}>
        Hết rồi
      </Button>
    );
  }
  if (phase !== 'open') {
    return (
      <span className={cn(LOCKED_CLASS, lockedSize)}>
        {phase === 'shop-closed' ? 'Quán nghỉ' : 'Đã chốt'}
      </span>
    );
  }
  if (qty > 0) {
    return (
      <Stepper
        value={qty}
        onChange={onQtyChange}
        itemName={name}
        max={Math.max(qty, maxQty)}
        className={isCard ? undefined : 'gap-px p-px shadow-none'}
      />
    );
  }
  return (
    <Button
      variant="ink"
      size="pill"
      aria-label={`Chọn ${name}`}
      onClick={onChoose}
      className={isCard ? 'pl-3' : 'w-11 px-0'}
    >
      <Icon name="plus" strokeWidth={2.6} className={isCard ? 'size-[18px]' : 'size-5'} />
      {isCard && 'Chọn'}
    </Button>
  );
}
