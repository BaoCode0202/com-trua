import { Input } from '@client/components/ui/input';
import { Label } from '@client/components/ui/label';
import { Stepper } from '@client/components/ui/stepper';
import { maxQtyForItem, type CartLine, type CartTotals } from '@client/lib/cart/cart';
import { cartStore } from '@client/lib/cart/cart-store';
import type { PublicMenuItem } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import { MAX_NOTE_LENGTH } from '@shared/order-limits';
import { formatVnd } from '@shared/money';

// Các phần dùng chung của "Mâm của bạn" ở cột phải (desktop) và Sheet (mobile).

interface CartLinesProps {
  lines: readonly CartLine[];
}

/** Desktop: tên món, số suất viết tay, đường chấm, thành tiền (NinhBinh). */
export function CartLineSummary({ lines }: CartLinesProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {lines.map((line) => (
        <li key={line.menuItemId} className="flex items-baseline gap-2.5">
          <span className="font-semibold">{line.name}</span>
          <span className="font-hand text-[21px] leading-none text-son-dark">x{line.qty}</span>
          <span
            aria-hidden="true"
            className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-line-dash"
          />
          <span className="font-bold whitespace-nowrap tabular-nums">
            {formatVnd(line.price * line.qty)}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface CartLineEditorProps extends CartLinesProps {
  items: readonly PublicMenuItem[];
  maxQtyPerOrder: number;
  onQtyChange: (item: PublicMenuItem, qty: number) => void;
}

/** Sheet mobile: tên, giá một suất, bộ cộng trừ (ThongBao "Mâm của bạn"). */
export function CartLineEditor({ lines, items, maxQtyPerOrder, onQtyChange }: CartLineEditorProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {lines.map((line) => {
        const item = items.find((candidate) => candidate.id === line.menuItemId);
        const max = item ? maxQtyForItem(lines, item, maxQtyPerOrder) : line.qty;
        return (
          <li key={line.menuItemId} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="font-bold">{line.name}</span>
              <span className="text-[13px] text-ink-muted">{formatVnd(line.price)}</span>
            </span>
            <Stepper
              value={line.qty}
              onChange={(qty) => (item ? onQtyChange(item, qty) : undefined)}
              itemName={line.name}
              max={Math.max(line.qty, max)}
              className="gap-px p-px shadow-none"
            />
          </li>
        );
      })}
    </ul>
  );
}

interface CartNoteFieldProps {
  id: string;
  note: string;
}

/** Ô "Ghi chú (đặt hộ ai?)", tối đa 200 ký tự, lưu luôn vào giỏ. */
export function CartNoteField({ id, note }: CartNoteFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} variant="hand" className="text-lg sm:text-xl">
        Ghi chú (đặt hộ ai?)
      </Label>
      <Input
        id={id}
        value={note}
        maxLength={MAX_NOTE_LENGTH}
        autoComplete="off"
        placeholder="VD: 1 suất gà đặt hộ chị Hà"
        onChange={(event) => cartStore.getState().setNote(event.target.value)}
        className="h-[46px] sm:text-[15px]"
      />
    </div>
  );
}

interface CartFeeProps {
  totals: CartTotals;
}

/** Dòng "Phí dịch vụ" và lời nhắc viết tay, chỉ khi đơn có phí (PLAN mục 15.2). */
export function CartFee({ totals }: CartFeeProps) {
  if (totals.serviceFee <= 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="font-semibold text-ink-soft">Phí dịch vụ</span>
        <span className="font-bold tabular-nums">{formatVnd(totals.serviceFee)}</span>
      </span>
      <span className="font-hand text-lg leading-snug text-nui">
        Đặt chung một đơn cho cả nhóm thì chỉ mất một lần phí nhé!
      </span>
    </div>
  );
}

interface CartTotalProps {
  totals: CartTotals;
  className?: string;
}

/** "Tổng cộng" chữ to màu son (NinhBinh). Tạm tính để hiển thị; số chính thức do DB tính. */
export function CartTotal({ totals, className }: CartTotalProps) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', className)}>
      <span className="text-[15px] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
        Tổng cộng
      </span>
      <span
        aria-live="polite"
        className="font-display text-4xl leading-none font-extrabold text-son tabular-nums"
      >
        {formatVnd(totals.total)}
      </span>
    </div>
  );
}
