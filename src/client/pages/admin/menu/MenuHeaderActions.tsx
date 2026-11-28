import { useRef, useState, type RefObject } from 'react';
import { Button } from '@client/components/ui/button';
import { useIsSavingMenuItems } from '@client/hooks/admin/useAdminMenu';
import type { AdminMenu, AdminMenuItem } from '@client/lib/admin/menu-data';
import type { MenuPhase } from '@client/lib/admin/menu-phase';
import { formatVnDayLabel } from '@shared/time';
import { CloseEarlyDialog } from './CloseEarlyDialog';
import { DeleteDraftDialog } from './DeleteDraftDialog';
import { DraftMenuActions } from './DraftMenuActions';
import { PublishDialog } from './PublishDialog';

interface MenuHeaderActionsProps {
  menuDate: string;
  /** null khi ngày chưa có menu (hoặc vừa xoá menu nháp). */
  menu: AdminMenu | null;
  items: readonly AdminMenuItem[];
  phase: MenuPhase | null;
  today: string;
  now: Date;
  /** Tiêu đề trang: nhận focus khi nút vừa bấm biến mất (publish xong, chốt xong, xoá xong). */
  headingRef: RefObject<HTMLHeadingElement | null>;
}

type DialogKind = 'publish' | 'close' | 'delete';

interface DialogState {
  kind: DialogKind;
  /** Menu lúc mở hộp: giữ lại để hộp đóng êm cả khi menu vừa đổi trạng thái hay bị xoá. */
  menu: AdminMenu;
  open: boolean;
}

/**
 * Nút bên phải dải đầu trang: nháp → Xoá / Publish, đang mở → Chốt sớm, đã chốt → không có gì.
 * Các hộp xác nhận nằm ngoài điều kiện theo trạng thái để không bị gỡ giữa chừng khi menu đổi.
 */
export function MenuHeaderActions({
  menuDate,
  menu,
  items,
  phase,
  today,
  now,
  headingRef,
}: MenuHeaderActionsProps) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const publishButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const triggerRefOf = (kind: DialogKind) => {
    if (kind === 'publish') return publishButtonRef;
    return kind === 'close' ? closeButtonRef : deleteButtonRef;
  };
  const isSaving = useIsSavingMenuItems(menuDate);

  const openDialog = (kind: DialogKind) => {
    if (menu) setDialog({ kind, menu, open: true });
  };
  const dialogProps = dialog && {
    open: dialog.open,
    onOpenChange: (open: boolean) =>
      setDialog((current) => (current ? { ...current, open } : current)),
    menu: dialog.menu,
    // Publish luôn ghi rõ thứ ngày; Chốt sớm và Xoá nói "hôm nay" cho gần gũi.
    dayName:
      dialog.kind !== 'publish' && dialog.menu.menuDate === today
        ? 'hôm nay'
        : formatVnDayLabel(dialog.menu.menuDate),
    returnFocusRef: triggerRefOf(dialog.kind),
    fallbackFocusRef: headingRef,
  };

  return (
    <>
      {menu && phase === 'draft' && (
        <DraftMenuActions
          menu={menu}
          items={items}
          now={now}
          isSaving={isSaving}
          deleteButtonRef={deleteButtonRef}
          publishButtonRef={publishButtonRef}
          onDelete={() => openDialog('delete')}
          onPublish={() => openDialog('publish')}
        />
      )}
      {menu && phase === 'open' && (
        <Button
          ref={closeButtonRef}
          variant="outline"
          disabled={isSaving}
          onClick={() => openDialog('close')}
          className="h-[46px] rounded-lg border-2 font-body font-bold shadow-sm"
        >
          Chốt sớm
        </Button>
      )}
      {dialog?.kind === 'publish' && dialogProps && <PublishDialog {...dialogProps} />}
      {dialog?.kind === 'close' && dialogProps && <CloseEarlyDialog {...dialogProps} />}
      {dialog?.kind === 'delete' && dialogProps && <DeleteDraftDialog {...dialogProps} />}
    </>
  );
}
