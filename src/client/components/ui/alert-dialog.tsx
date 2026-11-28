import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';
import { Button } from './button';
import { Icon } from './icon';
import {
  DIALOG_POSITION_CLASS,
  DIALOG_SURFACE_CLASS,
  OVERLAY_BACKDROP_CLASS,
  OVERLAY_CLOSE_CLASS,
  OVERLAY_DESCRIPTION_CLASS,
  OVERLAY_TITLE_CLASS,
} from './overlay-classes';

// Hộp thoại xác nhận việc không hoàn tác được (hủy đơn chưa trả, ThongBao). Bấm ra nền không đóng:
// người dùng phải chọn một trong hai nút, hoặc bấm × / Esc để giữ nguyên.

function AlertDialog(props: AlertDialogPrimitive.Root.Props) {
  return <AlertDialogPrimitive.Root {...props} />;
}

function AlertDialogTrigger(props: AlertDialogPrimitive.Trigger.Props) {
  return <AlertDialogPrimitive.Trigger {...props} />;
}

function AlertDialogContent({ className, ...props }: AlertDialogPrimitive.Popup.Props) {
  return (
    <AlertDialogPrimitive.Portal>
      <AlertDialogPrimitive.Backdrop className={OVERLAY_BACKDROP_CLASS} />
      <AlertDialogPrimitive.Popup
        className={cn(DIALOG_POSITION_CLASS, DIALOG_SURFACE_CLASS, className)}
        {...props}
      />
    </AlertDialogPrimitive.Portal>
  );
}

function AlertDialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex items-start justify-between gap-3', className)} {...props} />;
}

function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex gap-2.5 pt-1.5 *:flex-1', className)} {...props} />;
}

function AlertDialogTitle({ className, ...props }: AlertDialogPrimitive.Title.Props) {
  return <AlertDialogPrimitive.Title className={cn(OVERLAY_TITLE_CLASS, className)} {...props} />;
}

function AlertDialogDescription({ className, ...props }: AlertDialogPrimitive.Description.Props) {
  return (
    <AlertDialogPrimitive.Description
      className={cn(OVERLAY_DESCRIPTION_CLASS, className)}
      {...props}
    />
  );
}

interface AlertDialogCloseButtonProps {
  className?: string;
}

function AlertDialogCloseButton({ className }: AlertDialogCloseButtonProps) {
  return (
    <AlertDialogPrimitive.Close aria-label="Đóng" className={cn(OVERLAY_CLOSE_CLASS, className)}>
      <Icon name="close" />
    </AlertDialogPrimitive.Close>
  );
}

/** Nút "thôi, giữ nguyên" (bên trái): đóng hộp thoại, không làm gì. */
function AlertDialogCancel({ children, ...props }: AlertDialogPrimitive.Close.Props) {
  return (
    <AlertDialogPrimitive.Close render={<Button variant="outline" />} {...props}>
      {children}
    </AlertDialogPrimitive.Close>
  );
}

/** Nút thực hiện (bên phải, màu son). Nơi dùng tự đóng hộp thoại sau khi việc xong. */
function AlertDialogAction(props: ComponentProps<typeof Button>) {
  return <Button variant="primary" {...props} />;
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
};
