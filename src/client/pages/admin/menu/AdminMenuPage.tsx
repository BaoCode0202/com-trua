import { useRef } from 'react';
import { useSearchParams } from 'react-router';
import { ADMIN_CARD_CLASS, ADMIN_MAIN_CLASS } from '@client/components/admin/admin-classes';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import { useAdminMenuDay } from '@client/hooks/admin/useAdminMenu';
import { useNow } from '@client/hooks/useNow';
import { canEditMenuDate, menuPhase } from '@client/lib/admin/menu-phase';
import { canEditMenuItems } from '@client/lib/admin/menu-rules';
import { resolveMenuDate } from '@client/lib/admin/menu-view';
import { cn } from '@client/lib/utils';
import { vnDateOf } from '@shared/time';
import { DishLibrary } from './DishLibrary';
import { MenuDayHeader } from './MenuDayHeader';
import { MenuItemsCard } from './MenuItemsCard';
import { MenuItemsSkeleton } from './MenuSkeletons';
import { NoMenuCard } from './NoMenuCard';

/** Đồng hồ đếm ngược trên chip cập nhật mỗi 15 giây (yêu cầu: ít nhất mỗi phút). */
const CLOCK_TICK_MS = 15 * 1000;
const DATE_PARAM = 'date';
// Cột "Món trong menu" chiếm phần lớn; "Thư viện món" rộng ít nhất 320px, hẹp hơn thì xuống dưới.
const MENU_COLUMN_CLASS = 'flex-[999_1_560px]';
const LIBRARY_COLUMN_CLASS = 'flex-[1_1_320px]';

interface MenuColumnProps {
  menuDate: string;
  now: Date;
  canEdit: boolean;
  onCreated: () => void;
}

/** Cột trái: đang tải, lỗi, chưa có menu, hoặc bảng món. */
function MenuColumn({ menuDate, now, canEdit, onCreated }: MenuColumnProps) {
  const dayQuery = useAdminMenuDay(menuDate);

  if (dayQuery.isPending) return <MenuItemsSkeleton className={MENU_COLUMN_CLASS} />;
  if (dayQuery.isError) {
    return (
      <section
        aria-label="Món trong menu"
        className={cn(ADMIN_CARD_CLASS, MENU_COLUMN_CLASS, 'p-4')}
      >
        <QueryErrorNotice
          title="Chưa tải được menu ngày này"
          error={dayQuery.error}
          onRetry={() => void dayQuery.refetch()}
          isRetrying={dayQuery.isRefetching}
        />
      </section>
    );
  }

  const { menu, items, previousMenu } = dayQuery.data;
  if (!menu) {
    return (
      <NoMenuCard
        menuDate={menuDate}
        previousMenu={previousMenu}
        canEdit={canEdit}
        onCreated={onCreated}
        className={MENU_COLUMN_CLASS}
      />
    );
  }
  const phase = menuPhase(menu, now);
  return (
    <MenuItemsCard
      menu={menu}
      items={items}
      previousMenu={previousMenu}
      isDraft={phase === 'draft'}
      canEdit={canEditMenuItems(menuDate, phase, now)}
      className={MENU_COLUMN_CLASS}
    />
  );
}

/** Trang /admin/menu (PLAN mục 15.6, mockup AdminMenu). Ngày đang xem nằm trên URL: `?date=`. */
export function AdminMenuPage() {
  const now = useNow(CLOCK_TICK_MS);
  const today = vnDateOf(now);
  const [searchParams, setSearchParams] = useSearchParams();
  const menuDate = resolveMenuDate(searchParams.get(DATE_PARAM), today);
  const dayQuery = useAdminMenuDay(menuDate);
  const canEdit = canEditMenuDate(menuDate, now);
  const menu = dayQuery.data?.menu ?? null;
  // Mâm đã chốt (kể cả hôm nay) thì món chỉ xem: database từ chối sửa (MENU_READ_ONLY).
  const canEditItems = canEditMenuItems(menuDate, dayQuery.data ? menuPhase(menu, now) : null, now);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Hôm nay thì bỏ `?date=` cho gọn đường dẫn.
  const goToDate = (date: string) => setSearchParams(date === today ? {} : { [DATE_PARAM]: date });

  return (
    <>
      <MenuDayHeader
        menuDate={menuDate}
        today={today}
        now={now}
        day={dayQuery.data}
        isLoading={dayQuery.isPending}
        canEdit={canEdit}
        onGoToDate={goToDate}
        headingRef={headingRef}
      />
      <main className={cn(ADMIN_MAIN_CLASS, 'flex flex-wrap items-start gap-6')}>
        <MenuColumn
          menuDate={menuDate}
          now={now}
          canEdit={canEdit}
          onCreated={() => headingRef.current?.focus()}
        />
        <DishLibrary
          menuDate={menuDate}
          menu={menu}
          items={dayQuery.data?.items ?? []}
          canEdit={canEditItems}
          className={LIBRARY_COLUMN_CLASS}
        />
      </main>
    </>
  );
}
