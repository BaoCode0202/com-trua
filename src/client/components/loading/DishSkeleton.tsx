import { CoiPattern } from '@client/components/brand/CoiPattern';
import { Card } from '@client/components/ui/card';
import { Skeleton } from '@client/components/ui/skeleton';
import { cn } from '@client/lib/utils';

interface DishSkeletonProps {
  /** Bề rộng dòng tên món, VD `w-[78%]`, để các thẻ cạnh nhau không giống hệt nhau. */
  nameWidthClass?: string;
  className?: string;
}

/** Thẻ món đang tải, bản lưới desktop: ô ảnh giữ hoa văn chiếu cói mờ (TrangThaiTai). */
export function DishCardSkeleton({ nameWidthClass = 'w-[78%]', className }: DishSkeletonProps) {
  return (
    <Card className={cn('flex h-[250px] flex-col', className)}>
      <div className="relative h-[120px] border-b-[2.5px] border-ink">
        <CoiPattern variant="faded" className="opacity-50" />
        <span className="absolute top-1/2 left-1/2 size-[76px] -translate-1/2 rounded-full border-2 border-dashed border-line-dash bg-paper-raised" />
      </div>
      <div className="flex flex-1 flex-col gap-3.5 px-[18px] py-4">
        <Skeleton className={cn('h-[22px]', nameWidthClass)} />
        <div className="mt-auto flex items-center justify-between">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-10 w-[88px] rounded-full" />
        </div>
      </div>
    </Card>
  );
}

/** Thẻ món đang tải, bản hàng ngang mobile (TrangThaiTai). */
export function DishRowSkeleton({ nameWidthClass = 'w-4/5', className }: DishSkeletonProps) {
  return (
    <Card variant="tile" className={cn('flex items-center gap-3 p-2', className)}>
      <div className="relative size-[76px] flex-none overflow-hidden rounded-lg border-2 border-ink opacity-60">
        <CoiPattern variant="faded" size="sm" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className={cn('h-[18px]', nameWidthClass)} />
        <Skeleton className="h-4 w-[70px]" />
      </div>
      <Skeleton className="size-11 flex-none rounded-full" />
    </Card>
  );
}
