import type { RefObject } from 'react';
import { AdminPageHeader, AdminPageTitle } from '@client/components/admin/AdminPageHeader';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { Skeleton } from '@client/components/ui/skeleton';
import { menuPhase } from '@client/lib/admin/menu-phase';
import type { OrdersBoard } from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import { addDays, formatVnShortDate } from '@shared/time';
import { MenuStatusChip } from '../menu/MenuStatusChip';
import { DeliveredAction } from './DeliveredAction';

interface OrdersHeaderProps {
  date: string;
  today: string;
  now: Date;
  /** undefined khi đang tải hoặc tải lỗi. */
  board: OrdersBoard | undefined;
  isLoading: boolean;
  isLive: boolean;
  onGoToDate: (date: string) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

const DAY_BUTTON_CLASS = 'w-11 rounded-lg border-2 px-0';

/** "Cập nhật trực tiếp" khi Realtime đang nghe; không thì nói rõ trang vẫn tự hỏi lại. */
function LiveIndicator({ isLive }: { isLive: boolean }) {
  return (
    <span
      className={cn(
        'flex items-center gap-1.5 text-[13px]',
        isLive ? 'font-bold text-nui-dark' : 'font-semibold text-ink-muted',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-[9px] flex-none rounded-full',
          isLive ? 'bg-nui' : 'border-2 border-ink-faint',
        )}
      />
      {isLive ? 'Cập nhật trực tiếp' : 'Tự cập nhật mỗi 20 giây'}
    </span>
  );
}

/** Dải đầu trang /admin/orders (mockup AdminDonHang): đổi ngày, tiêu đề, chip, "Cơm đã tới". */
export function OrdersHeader({
  date,
  today,
  now,
  board,
  isLoading,
  isLive,
  onGoToDate,
  headingRef,
}: OrdersHeaderProps) {
  const menu = board?.menu ?? null;
  const actions = menu ? (
    <DeliveredAction menu={menu} now={now} headingRef={headingRef} />
  ) : undefined;

  return (
    <AdminPageHeader actions={actions}>
      <Button
        variant="outline"
        size="sm"
        aria-label="Ngày trước"
        onClick={() => onGoToDate(addDays(date, -1))}
        className={DAY_BUTTON_CLASS}
      >
        <Icon name="chevronLeft" className="size-[18px]" />
      </Button>
      {/* Mobile: tiêu đề một hàng riêng ở trên, hai nút đổi ngày đứng cạnh nhau bên dưới. */}
      <span className="max-sm:order-first max-sm:basis-full">
        <AdminPageTitle ref={headingRef}>Đơn hàng · {formatVnShortDate(date)}</AdminPageTitle>
      </span>
      <Button
        variant="outline"
        size="sm"
        aria-label="Ngày sau"
        onClick={() => onGoToDate(addDays(date, 1))}
        className={DAY_BUTTON_CLASS}
      >
        <Icon name="chevronRight" className="size-[18px]" />
      </Button>
      {board && (
        <MenuStatusChip phase={menuPhase(menu, now)} closesAt={menu?.closesAt ?? null} now={now} />
      )}
      {isLoading && <Skeleton className="h-8 w-40 rounded-full" />}
      <LiveIndicator isLive={isLive} />
      {date !== today && (
        <Button variant="text" onClick={() => onGoToDate(today)} className="text-sm">
          Về hôm nay
        </Button>
      )}
    </AdminPageHeader>
  );
}
