import type { RefObject } from 'react';
import { AdminPageHeader, AdminPageTitle } from '@client/components/admin/AdminPageHeader';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { Skeleton } from '@client/components/ui/skeleton';
import type { AdminMenuDay } from '@client/lib/admin/menu-data';
import { menuPhase } from '@client/lib/admin/menu-phase';
import { addDays, formatVnDayLabel } from '@shared/time';
import { MenuHeaderActions } from './MenuHeaderActions';
import { MenuStatusChip } from './MenuStatusChip';

interface MenuDayHeaderProps {
  menuDate: string;
  today: string;
  now: Date;
  /** undefined khi đang tải hoặc tải lỗi. */
  day: AdminMenuDay | undefined;
  isLoading: boolean;
  canEdit: boolean;
  onGoToDate: (date: string) => void;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

const DAY_BUTTON_CLASS = 'w-11 rounded-lg border-2 px-0';

/** Dải đầu trang /admin/menu: đổi ngày, tiêu đề, chip trạng thái, Publish / Chốt sớm. */
export function MenuDayHeader({
  menuDate,
  today,
  now,
  day,
  isLoading,
  canEdit,
  onGoToDate,
  headingRef,
}: MenuDayHeaderProps) {
  const menu = day?.menu ?? null;
  const phase = day ? menuPhase(menu, now) : null;

  // Luôn vẽ khi sửa được ngày này (kể cả lúc chưa có menu) để hộp xác nhận đang mở không bị gỡ
  // khi menu vừa bị xoá; `key` để đổi ngày là bỏ hết trạng thái hộp của ngày cũ.
  const actions = canEdit ? (
    <MenuHeaderActions
      key={menuDate}
      menuDate={menuDate}
      menu={menu}
      items={day?.items ?? []}
      phase={phase}
      today={today}
      now={now}
      headingRef={headingRef}
    />
  ) : undefined;

  return (
    <AdminPageHeader actions={actions}>
      <Button
        variant="outline"
        size="sm"
        aria-label="Ngày trước"
        onClick={() => onGoToDate(addDays(menuDate, -1))}
        className={DAY_BUTTON_CLASS}
      >
        <Icon name="chevronLeft" className="size-[18px]" />
      </Button>
      <AdminPageTitle ref={headingRef}>Menu {formatVnDayLabel(menuDate)}</AdminPageTitle>
      <Button
        variant="outline"
        size="sm"
        aria-label="Ngày sau"
        onClick={() => onGoToDate(addDays(menuDate, 1))}
        className={DAY_BUTTON_CLASS}
      >
        <Icon name="chevronRight" className="size-[18px]" />
      </Button>
      {phase && <MenuStatusChip phase={phase} closesAt={menu?.closesAt ?? null} now={now} />}
      {isLoading && <Skeleton className="h-8 w-44 rounded-full" />}
      {menuDate !== today && (
        <Button variant="text" onClick={() => onGoToDate(today)} className="text-sm">
          Về hôm nay
        </Button>
      )}
    </AdminPageHeader>
  );
}
