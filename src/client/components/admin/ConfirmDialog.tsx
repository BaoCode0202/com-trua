import type { ReactNode, RefObject } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/components/ui/alert-dialog';
import type { IconName } from '@client/components/ui/icon';
import { IconBadge, type BadgeTone } from '@client/components/ui/icon-badge';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon: IconName;
  tone: BadgeTone;
  title: ReactNode;
  description: ReactNode;
  /** Nút bên trái: thôi, giữ nguyên. */
  cancelLabel: string;
  /** Nút bên phải, màu son: làm luôn. */
  confirmLabel: string;
  busyLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  /** Nút đã mở hộp: đóng hộp thì focus về đây nếu nút còn. */
  returnFocusRef: RefObject<HTMLElement | null>;
  /** Việc xong làm nút đó biến mất (publish, chốt, xoá, lưu trữ): focus về đây. */
  fallbackFocusRef: RefObject<HTMLElement | null>;
  /** Hộp đã đóng hẳn (hết hiệu ứng): nơi dùng bỏ dữ liệu đang giữ cho hộp. */
  onClosed?: () => void;
}

function focusTarget(
  returnFocusRef: RefObject<HTMLElement | null>,
  fallbackFocusRef: RefObject<HTMLElement | null>,
): HTMLElement | null {
  return returnFocusRef.current?.isConnected ? returnFocusRef.current : fallbackFocusRef.current;
}

/**
 * Hộp xác nhận của trang admin (PLAN mục 15.9): huy hiệu icon, tiêu đề, câu giải thích, nút "thôi"
 * bên trái và nút làm (màu son) bên phải. Đang chạy thì không đóng được bằng Esc hay nút ×.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  icon,
  tone,
  title,
  description,
  cancelLabel,
  confirmLabel,
  busyLabel,
  isPending,
  onConfirm,
  returnFocusRef,
  fallbackFocusRef,
  onClosed,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen);
      }}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        onClosed?.();
        // Nút mở hộp bị gỡ trong lúc hộp đang đóng thì focus rơi về <body>: kéo về chỗ dự phòng.
        requestAnimationFrame(() => {
          const active = document.activeElement;
          if (active && active !== document.body) return;
          focusTarget(returnFocusRef, fallbackFocusRef)?.focus();
        });
      }}
    >
      <AlertDialogContent finalFocus={() => focusTarget(returnFocusRef, fallbackFocusRef)}>
        <AlertDialogHeader>
          <IconBadge icon={icon} tone={tone} />
          <AlertDialogCloseButton className="-mt-0.5 -mr-0.5" />
        </AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{description}</AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction isBusy={isPending} busyLabel={busyLabel} onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
