import { BatMenLam } from '@client/components/brand/BatMenLam';
import { CoiPattern, type CoiVariant } from '@client/components/brand/CoiPattern';
import { BOWL_TOPPINGS } from '@client/components/brand/palette';
import { Seal } from '@client/components/brand/Seal';
import { cn } from '@client/lib/utils';

export type DishLayout = 'card' | 'row';

interface DishArtProps {
  itemId: number;
  layout: DishLayout;
  isSoldOut: boolean;
  className?: string;
}

const COI_VARIANTS: readonly CoiVariant[] = ['red', 'green', 'blue'];

/**
 * Ô ảnh món: chiếu cói theo `id % 3`, bát men lam với màu thức ăn theo `id % 10` (PLAN mục 14.4).
 * Hết suất thì phủ mờ và đóng dấu "HẾT MẤT RỒI" (mobile: "HẾT").
 */
export function DishArt({ itemId, layout, isSoldOut, className }: DishArtProps) {
  const isCard = layout === 'card';
  return (
    <div
      className={cn(
        'relative overflow-hidden',
        isCard
          ? 'h-40 border-b-[2.5px] border-ink'
          : 'size-[78px] flex-none rounded-lg border-2 border-ink max-[359px]:size-16',
        className,
      )}
    >
      <CoiPattern
        variant={COI_VARIANTS[itemId % COI_VARIANTS.length]}
        size={isCard ? 'md' : 'sm'}
      />
      <div className={cn('absolute inset-0 flex items-center justify-center', isCard && 'pt-2')}>
        <BatMenLam
          topping={BOWL_TOPPINGS[itemId % BOWL_TOPPINGS.length]}
          className={isCard ? 'h-[106px] w-[132px]' : 'h-[53px] w-[66px] max-[359px]:w-[54px]'}
        />
      </div>
      {isSoldOut && (
        <div className="absolute inset-0 flex items-center justify-center bg-paper/85">
          <Seal
            rotate={-10}
            shadow={isCard ? 'md' : 'none'}
            className={cn(
              'font-display font-extrabold [--seal-gap:4px]',
              isCard
                ? 'rounded-sm px-4 py-2 text-[22px] tracking-[0.04em]'
                : 'rounded-xs border-2 px-[7px] py-0.5 text-sm [--seal-gap:0px]',
            )}
          >
            {isCard ? 'HẾT MẤT RỒI' : 'HẾT'}
          </Seal>
        </div>
      )}
    </div>
  );
}
