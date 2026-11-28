import type { ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
} from '@client/components/ui/alert-dialog';
import { Button } from '@client/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@client/components/ui/dialog';
import {
  DIALOG_SURFACE_CLASS,
  SHEET_HANDLE_CLASS,
  SHEET_SURFACE_CLASS,
} from '@client/components/ui/overlay-classes';
import { Sheet, SheetContent, SheetTrigger } from '@client/components/ui/sheet';
import { cn } from '@client/lib/utils';
import {
  CancelPaidBody,
  CancelUnpaidBody,
  PendingOrderBody,
  SoldOutBody,
  TraySheetBody,
} from './dialog-demos';
import { DarkFrame, KitchenSection, Specimen } from './Section';

// Mỗi hộp thoại hiện hai lần: bản xem trước tĩnh trong khung nền mờ (để so với ThongBao) và
// hộp thật mở bằng nút "Mở thử". Bản tĩnh dùng đúng class bề mặt và đúng phần ruột của hộp thật,
// đặt trong một Root luôn đóng để các phần Title, Description, Close có ngữ cảnh.

const FRAME_CLASS = 'h-[560px]';
const TRIGGER = <Button variant="outline" size="sm" className="self-start" />;
const FORM_SURFACE_CLASS = 'gap-2.5 p-[18px] pb-5';
const SOLD_OUT_SURFACE_CLASS = 'gap-3';

interface PreviewSurfaceProps {
  className?: string;
  children: ReactNode;
}

function PreviewSurface({ className, children }: PreviewSurfaceProps) {
  return <div className={cn(DIALOG_SURFACE_CLASS, 'w-full', className)}>{children}</div>;
}

function CancelUnpaidDemo() {
  return (
    <Specimen label="Hủy đơn chưa thanh toán · AlertDialog">
      <DarkFrame className={FRAME_CLASS}>
        <AlertDialog>
          <PreviewSurface>
            <CancelUnpaidBody />
          </PreviewSurface>
        </AlertDialog>
      </DarkFrame>
      <AlertDialog>
        <AlertDialogTrigger render={TRIGGER}>Mở thử</AlertDialogTrigger>
        <AlertDialogContent>
          <CancelUnpaidBody />
        </AlertDialogContent>
      </AlertDialog>
    </Specimen>
  );
}

function CancelPaidDemo() {
  return (
    <Specimen label="Hủy đơn đã thanh toán · Dialog">
      <DarkFrame className={FRAME_CLASS}>
        <Dialog>
          <PreviewSurface className={FORM_SURFACE_CLASS}>
            <CancelPaidBody idSuffix="preview" />
          </PreviewSurface>
        </Dialog>
      </DarkFrame>
      <Dialog>
        <DialogTrigger render={TRIGGER}>Mở thử</DialogTrigger>
        <DialogContent className={FORM_SURFACE_CLASS}>
          <CancelPaidBody idSuffix="live" />
        </DialogContent>
      </Dialog>
    </Specimen>
  );
}

function PendingOrderDemo() {
  return (
    <Specimen label="Còn đơn chờ thanh toán · Dialog">
      <DarkFrame className={FRAME_CLASS}>
        <Dialog>
          <PreviewSurface>
            <PendingOrderBody />
          </PreviewSurface>
        </Dialog>
      </DarkFrame>
      <Dialog>
        <DialogTrigger render={TRIGGER}>Mở thử</DialogTrigger>
        <DialogContent>
          <PendingOrderBody />
        </DialogContent>
      </Dialog>
    </Specimen>
  );
}

function SoldOutDemo() {
  return (
    <Specimen label="Món vừa hết lúc đặt · Dialog">
      <DarkFrame className={FRAME_CLASS}>
        <Dialog>
          <PreviewSurface className={SOLD_OUT_SURFACE_CLASS}>
            <SoldOutBody />
          </PreviewSurface>
        </Dialog>
      </DarkFrame>
      <Dialog>
        <DialogTrigger render={TRIGGER}>Mở thử</DialogTrigger>
        <DialogContent className={SOLD_OUT_SURFACE_CLASS}>
          <SoldOutBody />
        </DialogContent>
      </Dialog>
    </Specimen>
  );
}

function TraySheetDemo() {
  return (
    <Specimen label="Mâm của bạn (mobile, trượt lên) · Sheet">
      <DarkFrame className={cn(FRAME_CLASS, 'items-end p-0')}>
        <Sheet>
          <div className={cn(SHEET_SURFACE_CLASS, 'w-full')}>
            <span aria-hidden="true" className={SHEET_HANDLE_CLASS} />
            <TraySheetBody idSuffix="preview" />
          </div>
        </Sheet>
      </DarkFrame>
      <Sheet>
        <SheetTrigger render={TRIGGER}>Mở thử</SheetTrigger>
        <SheetContent>
          <TraySheetBody idSuffix="live" />
        </SheetContent>
      </Sheet>
    </Specimen>
  );
}

export function DialogSection() {
  return (
    <KitchenSection id="dialog" title="Hộp thoại" reference="ThongBao.dc.html">
      <div className="grid gap-x-6 gap-y-7 md:grid-cols-2 lg:grid-cols-3">
        <CancelUnpaidDemo />
        <CancelPaidDemo />
        <PendingOrderDemo />
        <SoldOutDemo />
        <TraySheetDemo />
      </div>
    </KitchenSection>
  );
}
