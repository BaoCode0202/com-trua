import { PRESSABLE_CLASS } from '@client/components/ui/button-variants';
import { FILTER_LABELS, type MyOrdersFilter } from '@client/lib/orders/my-orders';
import { cn } from '@client/lib/utils';

interface FilterTabsProps {
  value: MyOrdersFilter;
  onChange: (filter: MyOrdersFilter) => void;
}

const FILTERS: readonly MyOrdersFilter[] = ['all', 'active', 'refund'];

/** Mobile chật nên rút gọn "Hủy & hoàn tiền" thành "Hủy & hoàn" (DonCuaToiMobile). */
const SHORT_LABELS: Readonly<Partial<Record<MyOrdersFilter, string>>> = {
  refund: 'Hủy & hoàn',
};

/** Ba nút lọc dạng viên thuốc (role="group", aria-pressed như mockup). */
export function FilterTabs({ value, onChange }: FilterTabsProps) {
  return (
    <div role="group" aria-label="Lọc đơn" className="flex flex-wrap gap-2 sm:gap-2.5">
      {FILTERS.map((filter) => {
        const isActive = filter === value;
        const shortLabel = SHORT_LABELS[filter];
        return (
          <button
            key={filter}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(filter)}
            className={cn(
              'h-11 cursor-pointer rounded-full border-2 border-ink px-3.5 text-sm font-bold sm:px-[18px] sm:text-[15px]',
              isActive
                ? 'bg-ink text-paper-raised'
                : cn('bg-paper-raised text-ink hover:bg-paper-deep sm:shadow-sm', PRESSABLE_CLASS),
            )}
          >
            {shortLabel ? (
              <>
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{FILTER_LABELS[filter]}</span>
              </>
            ) : (
              FILTER_LABELS[filter]
            )}
          </button>
        );
      })}
    </div>
  );
}
