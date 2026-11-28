import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import type { MenuDialogProps } from './menu-dialog-props';

/**
 * Xác nhận "Chốt sớm" (PLAN mục 15.6, 15.9). Database cũng cho hết hạn ngay các đơn đang chờ
 * chuyển khoản, nên câu giải thích nói rõ điều đó.
 */
export function CloseEarlyDialog({ menu, dayName, ...dialog }: MenuDialogProps) {
  const { closeEarly } = useAdminMenuActions(menu.menuDate);

  async function confirm(): Promise<void> {
    try {
      await closeEarly.mutateAsync(menu.id);
      dialog.onOpenChange(false);
      showToast({ kind: 'neutral', title: `Đã chốt mâm ${dayName}` });
    } catch (error) {
      showErrorToast('Chưa chốt được mâm', error);
    }
  }

  return (
    <ConfirmDialog
      {...dialog}
      icon="lock"
      tone="son"
      title={`Chốt mâm ${dayName} ngay bây giờ?`}
      description="Mọi người sẽ không đặt thêm được nữa. Đơn nào còn đang chờ chuyển khoản cũng hết hạn thanh toán luôn."
      cancelLabel="Để mở tiếp"
      confirmLabel="Chốt luôn"
      busyLabel="Đang chốt…"
      isPending={closeEarly.isPending}
      onConfirm={() => void confirm()}
    />
  );
}
