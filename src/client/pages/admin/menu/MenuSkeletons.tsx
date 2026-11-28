import { ADMIN_CARD_CLASS, ADMIN_CARD_HEADER_CLASS } from '@client/components/admin/admin-classes';
import { Skeleton } from '@client/components/ui/skeleton';
import { cn } from '@client/lib/utils';

// Skeleton đúng bố cục thật của trang /admin/menu (PLAN mục 15.10, TrangThaiTai).

const ROW_NAME_WIDTHS = ['w-40', 'w-28', 'w-36', 'w-44', 'w-24'] as const;
const LIBRARY_NAME_WIDTHS = ['w-36', 'w-28', 'w-40', 'w-24', 'w-32', 'w-28'] as const;

interface SkeletonProps {
  className?: string;
}

/** Thẻ "Món trong menu" đang tải. */
export function MenuItemsSkeleton({ className }: SkeletonProps) {
  return (
    <div role="status" aria-busy="true" className={cn(ADMIN_CARD_CLASS, className)}>
      <span className="sr-only">Đang tải menu…</span>
      <div className={ADMIN_CARD_HEADER_CLASS}>
        <Skeleton className="h-6 w-56" />
      </div>
      <div className="flex flex-col">
        {ROW_NAME_WIDTHS.map((width) => (
          <div
            key={width}
            className="flex items-center gap-4 border-t-[1.5px] border-dashed border-line-dash px-[18px] py-2 first:border-t-0"
          >
            <Skeleton className="h-[30px] w-[54px] flex-none rounded-full" />
            <Skeleton className={cn('h-4 flex-none', width)} />
            <Skeleton className="ml-auto h-11 w-[118px] flex-none rounded-md" />
            <Skeleton className="hidden h-11 w-[76px] flex-none rounded-md sm:block" />
            <Skeleton className="hidden size-11 flex-none rounded-md sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Danh sách "Thư viện món" đang tải. */
export function DishLibrarySkeleton() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Đang tải thư viện món…</span>
      {LIBRARY_NAME_WIDTHS.map((width, index) => (
        <div
          key={`${width}-${index}`}
          className="flex min-h-[52px] items-center justify-between gap-3 border-b-[1.5px] border-dashed border-line-dash px-4 py-2 last:border-b-0"
        >
          <span className="flex flex-col gap-1.5">
            <Skeleton className={cn('h-4', width)} />
            <Skeleton className="h-3 w-28" />
          </span>
          <Skeleton className="h-11 w-[72px] flex-none rounded-md" />
        </div>
      ))}
    </div>
  );
}
