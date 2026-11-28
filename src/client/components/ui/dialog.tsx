import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';
import { Icon } from './icon';
import {
  DIALOG_POSITION_CLASS,
  DIALOG_SURFACE_CLASS,
  OVERLAY_BACKDROP_CLASS,
  OVERLAY_CLOSE_CLASS,
  OVERLAY_DESCRIPTION_CLASS,
  OVERLAY_TITLE_CLASS,
} from './overlay-classes';

// Hộp thoại đóng được bằng nút ×, phím Esc và bấm ra nền (ThongBao). Việc bắt buộc phải trả lời
// (hủy đơn) thì dùng AlertDialog.

function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root {...props} />;
}

function DialogTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger {...props} />;
}

function DialogPortal(props: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal {...props} />;
}

function DialogClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close {...props} />;
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return <DialogPrimitive.Backdrop className={cn(OVERLAY_BACKDROP_CLASS, className)} {...props} />;
}

interface DialogCloseButtonProps {
  className?: string;
}

/** Nút × ở góc trên phải. Đặt trong hàng đầu của hộp thoại, cạnh huy hiệu icon. */
function DialogCloseButton({ className }: DialogCloseButtonProps) {
  return (
    <DialogPrimitive.Close aria-label="Đóng" className={cn(OVERLAY_CLOSE_CLASS, className)}>
      <Icon name="close" />
    </DialogPrimitive.Close>
  );
}

function DialogContent({ className, children, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        className={cn(DIALOG_POSITION_CLASS, DIALOG_SURFACE_CLASS, className)}
        {...props}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

/** Hàng đầu hộp thoại: huy hiệu icon bên trái, nút đóng bên phải. */
function DialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex items-start justify-between gap-3', className)} {...props} />;
}

/** Hàng nút cuối hộp thoại. Nút chính (và nút nguy hiểm màu son) nằm bên phải. */
function DialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex gap-2.5 pt-1.5 *:flex-1', className)} {...props} />;
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title className={cn(OVERLAY_TITLE_CLASS, className)} {...props} />;
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description className={cn(OVERLAY_DESCRIPTION_CLASS, className)} {...props} />
  );
}

export {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
