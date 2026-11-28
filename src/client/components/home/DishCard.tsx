import { Chip } from '@client/components/ui/chip';
import { Icon } from '@client/components/ui/icon';
import { itemStock, type HomePhase, type PublicMenuItem } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { DishAction } from './DishAction';
import { DishArt, type DishLayout } from './DishArt';

interface DishCardProps {
  item: PublicMenuItem;
  layout: DishLayout;
  phase: HomePhase;
  qty: number;
  maxQty: number;
  onChoose: (item: PublicMenuItem) => void;
  onQtyChange: (item: PublicMenuItem, qty: number) => void;
}

// Cùng dáng với <Card> (`card`, `tile`) nhưng là thẻ <article> để mỗi món là một khối riêng.
const SURFACE_CLASS = 'overflow-hidden border-ink bg-paper-raised text-ink';
const LAYOUT_CLASS: Readonly<Record<DishLayout, string>> = {
  card: 'relative flex flex-col rounded-4xl border-[2.5px] shadow-xl',
  row: 'flex flex-wrap items-center gap-3 rounded-3xl border-2 p-2 shadow-md max-[359px]:gap-y-1.5',
};

function lowStockText(remaining: number | null, layout: DishLayout): string {
  return layout === 'card' ? `Còn ${remaining} suất · nhanh tay nhé!` : `Còn ${remaining} suất`;
}

interface DishChipsProps {
  tag: string | null;
  lowText: string | null;
  layout: DishLayout;
}

/** Nhãn món ("Đặc sản Ninh Bình") và chip còn ít suất. Desktop: góc trên ô ảnh; mobile: dưới giá. */
function DishChips({ tag, lowText, layout }: DishChipsProps) {
  if (!tag && !lowText) return null;
  if (layout === 'row') {
    return (
      <span className="flex flex-wrap gap-1 pt-0.5">
        {tag && (
          <Chip tone="lua" size="sm">
            {tag}
          </Chip>
        )}
        {lowText && (
          <Chip tone="lua" size="sm">
            {lowText}
          </Chip>
        )}
      </span>
    );
  }
  return (
    <span className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
      {tag && (
        <Chip
          tone="special"
          icon={<Icon name="star" strokeWidth={1.8} className="size-[15px] fill-lua text-ink" />}
        >
          {tag}
        </Chip>
      )}
      {lowText && <Chip tone="lua">{lowText}</Chip>}
    </span>
  );
}

/**
 * Thẻ món (NinhBinh): ô ảnh, tên, giá, nút "Chọn"/bộ cộng trừ. `row` là thẻ hàng ngang ở mobile
 * (NinhBinhMobile).
 */
export function DishCard({
  item,
  layout,
  phase,
  qty,
  maxQty,
  onChoose,
  onQtyChange,
}: DishCardProps) {
  const stock = itemStock(item);
  const isCard = layout === 'card';
  // Hết suất thì bỏ nhãn đi cho dấu "HẾT MẤT RỒI" nổi rõ, như mockup.
  const tag = stock.isSoldOut ? null : item.tag;
  const lowText = stock.isLow ? lowStockText(stock.remaining, layout) : null;
  const action = (
    <DishAction
      name={item.name}
      layout={layout}
      phase={phase}
      isSoldOut={stock.isSoldOut}
      qty={qty}
      maxQty={maxQty}
      onChoose={() => onChoose(item)}
      onQtyChange={(next) => onQtyChange(item, next)}
    />
  );

  return (
    <article className={cn(SURFACE_CLASS, LAYOUT_CLASS[layout])}>
      <DishArt itemId={item.id} layout={layout} isSoldOut={stock.isSoldOut} />
      {isCard && <DishChips tag={tag} lowText={lowText} layout={layout} />}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col',
          isCard ? 'gap-3 px-[18px] pt-4 pb-[18px]' : 'gap-0.5',
        )}
      >
        <h3
          className={cn(
            'm-0 font-display font-bold',
            // Cỡ chữ trước, khoảng dòng sau: cn bỏ `leading-*` đứng trước `text-*`.
            isCard ? 'text-[23px] leading-[1.15]' : 'text-lg leading-[1.15]',
          )}
        >
          {item.name}
        </h3>
        {isCard ? (
          <div className="mt-auto flex items-center justify-between gap-2.5">
            <span className="text-[19px] font-extrabold text-son tabular-nums">
              {formatVnd(item.price)}
            </span>
            {action}
          </div>
        ) : (
          <>
            <span className="text-[15.5px] font-extrabold text-son tabular-nums">
              {formatVnd(item.price)}
            </span>
            <DishChips tag={tag} lowText={lowText} layout={layout} />
          </>
        )}
      </div>
      {!isCard && (
        // Màn rất hẹp: bộ cộng trừ xuống dòng riêng để tên món không bị bóp còn vài chữ.
        <div
          className={cn(
            'flex flex-none items-center',
            qty > 0 && 'max-[359px]:basis-full max-[359px]:justify-end',
          )}
        >
          {action}
        </div>
      )}
    </article>
  );
}
