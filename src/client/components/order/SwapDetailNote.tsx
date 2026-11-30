import { Icon } from '@client/components/ui/icon';
import { swapDetail, type OrderLine } from '@client/lib/orders/order-line';
import { cn } from '@client/lib/utils';

interface SwapDetailNoteProps {
  line: Pick<OrderLine, 'swappedFrom' | 'swapNote'>;
  className?: string;
}

/**
 * Dòng phụ dưới một món đã được admin đổi (Phase 11): "đổi từ Cá kho riềng · Quán báo hết món".
 * Chữ thường, đọc được bằng trình đọc màn hình; món chưa từng đổi thì không vẽ gì.
 */
export function SwapDetailNote({ line, className }: SwapDetailNoteProps) {
  const detail = swapDetail(line);
  if (!detail) return null;
  return (
    <span
      className={cn(
        'flex items-start gap-1 text-[12.5px] leading-snug font-semibold text-lua-ink sm:text-[13px]',
        className,
      )}
    >
      <Icon name="undo" strokeWidth={2.4} className="mt-px size-3.5 flex-none" />
      {detail}
    </span>
  );
}
