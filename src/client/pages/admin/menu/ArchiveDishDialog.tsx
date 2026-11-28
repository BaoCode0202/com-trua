import type { RefObject } from 'react';
import { ConfirmDialog } from '@client/components/admin/ConfirmDialog';
import { useDishActions } from '@client/hooks/admin/useAdminMenu';
import type { AdminDish } from '@client/lib/admin/menu-data';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';

interface ArchiveDishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dish: AdminDish | null;
  /** Nút vừa mở hộp; lưu trữ xong thì dòng đó biến mất nên focus về `fallbackFocusRef`. */
  openerRef: RefObject<HTMLElement | null>;
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

/** Xác nhận lưu trữ một món: ẩn khỏi thư viện, menu cũ vẫn giữ món đó, khôi phục lại được. */
export function ArchiveDishDialog({
  open,
  onOpenChange,
  dish,
  openerRef,
  fallbackFocusRef,
}: ArchiveDishDialogProps) {
  const { archiveDish } = useDishActions();

  async function confirm(): Promise<void> {
    if (!dish) return;
    try {
      await archiveDish.mutateAsync(dish.id);
      onOpenChange(false);
      showToast({ kind: 'neutral', title: `Đã lưu trữ món ${dish.name}` });
    } catch (error) {
      showErrorToast(`Chưa lưu trữ được ${dish.name}`, error);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      icon="archive"
      tone="son"
      title={`Lưu trữ món ${dish?.name ?? ''}?`}
      description="Món sẽ ẩn khỏi thư viện (khôi phục lại được ở mục Món đã lưu trữ). Các menu đã có món này vẫn giữ nguyên."
      cancelLabel="Thôi"
      confirmLabel="Lưu trữ"
      busyLabel="Đang lưu trữ…"
      isPending={archiveDish.isPending}
      onConfirm={() => void confirm()}
      returnFocusRef={openerRef}
      fallbackFocusRef={fallbackFocusRef}
    />
  );
}
