import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import type { MenuDialogProps } from './menu-dialog-props';

/**
 * Xác nhận Publish (Baro duyệt): publish xong thì không quay lại nháp được. `dayName` ở đây luôn
 * là thứ và ngày ("thứ Hai 30/11"), kể cả khi là hôm nay.
 */
export function PublishDialog({ menu, dayName, ...dialog }: MenuDialogProps) {
  const { publish } = useAdminMenuActions(menu.menuDate);

  async function confirm(): Promise<void> {
    try {
      await publish.mutateAsync(menu.id);
      dialog.onOpenChange(false);
      // Không nhắc Discord: webhook có thể chưa cấu hình, Worker bỏ qua mà không báo lỗi.
      showToast({
        kind: 'success',
        title: `Đã mở mâm ${dayName}`,
        description: 'Mọi người đã đặt được rồi.',
      });
    } catch (error) {
      showErrorToast('Chưa publish được menu', error);
    }
  }

  return (
    <ConfirmDialog
      {...dialog}
      icon="bowl"
      tone="nui"
      title={`Publish menu ${dayName}?`}
      description="Cả nhà sẽ thấy và đặt được ngay. Đã publish thì không quay lại nháp được."
      cancelLabel="Để sau"
      confirmLabel="Publish"
      busyLabel="Đang publish…"
      isPending={publish.isPending}
      onConfirm={() => void confirm()}
    />
  );
}
