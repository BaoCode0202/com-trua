import { useRef } from 'react';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CARD_HEADER_CLASS,
  ADMIN_CARD_TITLE_CLASS,
} from '@client/components/admin/admin-classes';
import { Button } from '@client/components/ui/button';
import { Table, TableBody, TableHead, TableHeader } from '@client/components/ui/table';
import { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import { useCopyMenuItems } from '@client/hooks/admin/useCopyMenuItems';
import type { AdminMenu, AdminMenuItem, PreviousMenuRef } from '@client/lib/admin/menu-data';
import { emptyCopyToast } from '@client/lib/admin/menu-feedback';
import { menuSummaryLabel } from '@client/lib/admin/menu-view';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import { formatVnDayLabel } from '@shared/time';
import { MenuItemRow } from './MenuItemRow';

interface MenuItemsCardProps {
  menu: AdminMenu;
  items: AdminMenuItem[];
  previousMenu: PreviousMenuRef | null;
  isDraft: boolean;
  canEdit: boolean;
  className?: string;
}

const HEAD_CLASS = 'h-auto px-2 py-2.5 text-[12.5px] font-bold tracking-[0.06em] text-ink-muted';

interface CopyPreviousButtonProps {
  menu: AdminMenu;
  previousMenu: PreviousMenuRef;
}

/** "Copy menu hôm trước" ở đầu thẻ, chỉ hiện khi menu chưa có món nào. */
function CopyPreviousButton({ menu, previousMenu }: CopyPreviousButtonProps) {
  const copyItems = useCopyMenuItems(menu.menuDate);

  async function copy(): Promise<void> {
    try {
      const copied = await copyItems.mutateAsync({
        fromMenuId: previousMenu.id,
        toMenuId: menu.id,
      });
      // Món của menu cũ có thể vừa bị lưu trữ hết: báo rõ thay vì im lặng như đã xong.
      if (copied === 0) showToast(emptyCopyToast(formatVnDayLabel(previousMenu.menuDate)));
    } catch (error) {
      showErrorToast('Chưa copy được menu hôm trước', error);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      isBusy={copyItems.isPending}
      busyLabel="Đang copy…"
      onClick={() => void copy()}
      className="rounded-lg border-2 bg-paper px-3.5 font-body text-sm font-bold"
    >
      Copy menu hôm trước
    </Button>
  );
}

interface EmptyItemsProps {
  previousMenu: PreviousMenuRef | null;
  canCopy: boolean;
}

function EmptyItems({ previousMenu, canCopy }: EmptyItemsProps) {
  return (
    <p className="m-0 px-[18px] py-8 text-center text-ink-soft">
      Menu chưa có món nào. Thêm món từ <strong className="text-ink">Thư viện món</strong>
      {canCopy && previousMenu
        ? `, hoặc copy menu ${formatVnDayLabel(previousMenu.menuDate)} (${previousMenu.itemCount} món).`
        : ' nhé.'}
    </p>
  );
}

/** Thẻ "Món trong menu" (AdminMenu): bảng món của ngày đang xem. */
export function MenuItemsCard({
  menu,
  items,
  previousMenu,
  isDraft,
  canEdit,
  className,
}: MenuItemsCardProps) {
  const { updateItem, removeItem } = useAdminMenuActions(menu.menuDate);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canCopy =
    canEdit && items.length === 0 && previousMenu !== null && previousMenu.itemCount > 0;

  return (
    <section aria-labelledby="menu-items-title" className={cn(ADMIN_CARD_CLASS, className)}>
      <div className={ADMIN_CARD_HEADER_CLASS}>
        <h2
          id="menu-items-title"
          ref={headingRef}
          tabIndex={-1}
          className={cn(ADMIN_CARD_TITLE_CLASS, 'outline-none')}
        >
          Món trong menu{' '}
          <span className="font-body text-sm font-semibold text-ink-muted">
            {menuSummaryLabel(items, isDraft)}
          </span>
        </h2>
        {canCopy && previousMenu && <CopyPreviousButton menu={menu} previousMenu={previousMenu} />}
      </div>
      {items.length === 0 ? (
        <EmptyItems previousMenu={previousMenu} canCopy={canCopy} />
      ) : (
        <Table label="Món trong menu" variant="bare" className="min-w-[640px] text-[14.5px]">
          <TableHeader className="border-b-0 bg-transparent text-[12.5px]">
            <tr>
              <TableHead className={cn(HEAD_CLASS, 'pl-[18px]')}>Bán</TableHead>
              <TableHead className={HEAD_CLASS}>Món</TableHead>
              <TableHead className={HEAD_CLASS}>Giá hôm nay</TableHead>
              <TableHead className={HEAD_CLASS}>Số suất</TableHead>
              <TableHead className={HEAD_CLASS}>Đã giữ</TableHead>
              <TableHead className={cn(HEAD_CLASS, 'pr-[18px] text-right')}>Bỏ</TableHead>
            </tr>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <MenuItemRow
                key={item.id}
                item={item}
                isDraft={isDraft}
                canEdit={canEdit}
                updateItem={updateItem}
                removeItem={removeItem}
                onRemoved={() => headingRef.current?.focus()}
              />
            ))}
          </TableBody>
        </Table>
      )}
      <p className="m-0 border-t-2 border-ink px-[18px] py-3 text-[13.5px] text-ink-muted">
        Món đã có người đặt thì chỉ tắt được, không bỏ khỏi menu. Để trống &quot;Số suất&quot; là
        không giới hạn.
      </p>
    </section>
  );
}
