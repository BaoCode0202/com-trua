import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';
import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';
import {
  OVERLAY_BACKDROP_CLASS,
  OVERLAY_DESCRIPTION_CLASS,
  SHEET_HANDLE_CLASS,
  SHEET_POSITION_CLASS,
  SHEET_SURFACE_CLASS,
} from './overlay-classes';

// Sheet trượt từ dưới lên cho mobile ("Mâm của bạn" trong ThongBao). Design chỉ có sheet đáy,
// nên không có các hướng khác.

function Sheet(props: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root {...props} />;
}

function SheetTrigger(props: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger {...props} />;
}

function SheetClose(props: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close {...props} />;
}

function SheetContent({ className, children, ...props }: SheetPrimitive.Popup.Props) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Backdrop className={OVERLAY_BACKDROP_CLASS} />
      <SheetPrimitive.Popup
        className={cn(SHEET_POSITION_CLASS, SHEET_SURFACE_CLASS, className)}
        {...props}
      >
        <span aria-hidden="true" className={SHEET_HANDLE_CLASS} />
        {children}
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex items-center justify-between gap-3', className)} {...props} />;
}

function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div className={cn('flex items-center justify-between gap-2.5 pt-1', className)} {...props} />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      className={cn(
        'm-0 font-display text-[22px] leading-tight font-extrabold text-ink',
        className,
      )}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description className={cn(OVERLAY_DESCRIPTION_CLASS, className)} {...props} />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
