import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import type { MenuDialogProps } from './menu-dialog-props';

/** Xác nhận xoá menu nháp (lối thoát khi nháp đã quá giờ chốt). */
export function DeleteDraftDialog({ menu, dayName, ...dialog }: MenuDialogProps) {
  const { deleteDraft } = useAdminMenuActions(menu.menuDate);

  async function confirm(): Promise<void> {
    try {
      await deleteDraft.mutateAsync(menu.id);
      dialog.onOpenChange(false);
      showToast({ kind: 'neutral', title: `Đã xoá menu nháp ${dayName}` });
    } catch (error) {
      showErrorToast('Chưa xoá được menu nháp', error);
    }
  }

  return (
    <ConfirmDialog
      {...dialog}
      icon="trash"
      tone="son"
      title={`Xoá menu nháp ${dayName}?`}
      description="Menu này chưa ai thấy. Xoá xong, các món đã chọn cho ngày này cũng bỏ theo; món trong thư viện vẫn còn nguyên."
      cancelLabel="Thôi"
      confirmLabel="Xoá menu"
      busyLabel="Đang xoá…"
      isPending={deleteDraft.isPending}
      onConfirm={() => void confirm()}
    />
  );
}
