import { Link } from 'react-router';
import { BatTrong } from '@client/components/brand/BatTrong';
import { Button } from '@client/components/ui/button';
import { buttonVariants } from '@client/components/ui/button-variants';
import { HOME_PATH } from '@client/lib/login-intent';
import type { MyOrdersFilter } from '@client/lib/orders/my-orders';
import { cn } from '@client/lib/utils';
import { emptyCopy } from './my-orders-view';

interface OrdersEmptyProps {
  filter: MyOrdersFilter;
  /** Có đơn nhưng bộ lọc không còn đơn nào: nút "Xem tất cả đơn" thay cho "Xem mâm hôm nay". */
  hasAnyOrder: boolean;
  onShowAll: () => void;
}

const CTA_CLASS = 'h-[50px] rounded-2xl px-5 text-[17px] sm:h-[52px] sm:px-[22px] sm:text-lg';

/** "Bát còn trống trơn, Đặt mâm đầu tiên thôi!" (mockup DonCuaToi, trạng thái trống). */
export function OrdersEmpty({ filter, hasAnyOrder, onShowAll }: OrdersEmptyProps) {
  const copy = emptyCopy(filter, hasAnyOrder);
  const isFiltered = hasAnyOrder && filter !== 'all';

  return (
    <div className="flex flex-col items-center gap-2.5 rounded-5xl border-[2.5px] border-dashed border-line-dash bg-paper-raised px-4 py-8 text-center sm:gap-3.5 sm:rounded-[26px] sm:px-6 sm:py-12">
      <BatTrong className="h-[88px] w-[110px] sm:h-28 sm:w-[140px]" />
      <span className="font-hand text-[22px] leading-tight text-son sm:text-[26px]">
        {copy.hand}
      </span>
      <p className="m-0 font-display text-2xl leading-[1.1] font-extrabold text-balance sm:text-[30px]">
        {copy.title}
      </p>
      {isFiltered ? (
        <Button
          variant="outline"
          size="md"
          className={cn(CTA_CLASS, 'shadow-md')}
          onClick={onShowAll}
        >
          Xem tất cả đơn
        </Button>
      ) : (
        <Link
          to={HOME_PATH}
          className={cn(buttonVariants({ size: 'md' }), CTA_CLASS, 'sm:shadow-lg')}
        >
          Xem mâm hôm nay
        </Link>
      )}
    </div>
  );
}
