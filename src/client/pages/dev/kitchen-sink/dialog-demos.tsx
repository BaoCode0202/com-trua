import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogCloseButton,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/components/ui/alert-dialog';
import { Button } from '@client/components/ui/button';
import { Chip } from '@client/components/ui/chip';
import {
  DialogClose,
  DialogCloseButton,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/components/ui/dialog';
import { IconBadge } from '@client/components/ui/icon-badge';
import { Checkbox, Input, Select } from '@client/components/ui/input';
import { Label } from '@client/components/ui/label';
import { SheetFooter, SheetHeader, SheetTitle } from '@client/components/ui/sheet';
import { Stepper } from '@client/components/ui/stepper';

// Nội dung năm hộp thoại mẫu của mockup ThongBao. Mỗi phần chỉ là ruột hộp thoại: trang
// kitchen-sink đặt nó vào một hộp thật (bấm "Mở thử") và vào một bản xem trước tĩnh.
// Số liệu (mã đơn, số tiền, tên món) là dữ liệu mẫu của mockup.

interface DemoBodyProps {
  /** Hậu tố id cho các ô nhập, để bản xem trước và hộp thật không trùng id. */
  idSuffix: string;
}

/** Hủy đơn chưa thanh toán (AlertDialog). Nút nguy hiểm màu son nằm bên phải. */
export function CancelUnpaidBody() {
  return (
    <>
      <AlertDialogHeader>
        <IconBadge icon="trash" tone="son" />
        <AlertDialogCloseButton className="-mt-0.5 -mr-0.5" />
      </AlertDialogHeader>
      <AlertDialogTitle>Hủy đơn CMA7K2Q9?</AlertDialogTitle>
      <AlertDialogDescription>
        Đơn chưa thanh toán. Hủy xong, 3 suất sẽ được trả lại mâm cho mọi người.
      </AlertDialogDescription>
      <AlertDialogFooter>
        <AlertDialogCancel>Giữ đơn</AlertDialogCancel>
        <AlertDialogAction>Hủy đơn</AlertDialogAction>
      </AlertDialogFooter>
    </>
  );
}

/** Hủy đơn đã thanh toán, kèm form tài khoản nhận hoàn tiền (Dialog). */
export function CancelPaidBody({ idSuffix }: DemoBodyProps) {
  return (
    <>
      <div className="flex items-center gap-3">
        <IconBadge icon="undo" tone="lua" size="md" />
        <DialogTitle className="text-xl">Hủy đơn và nhận lại 124.000đ</DialogTitle>
      </div>
      <DialogDescription className="text-sm">
        Cho mình xin tài khoản để hoàn tiền nhé.
      </DialogDescription>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`refund-bank-${idSuffix}`}>Ngân hàng</Label>
        <Select id={`refund-bank-${idSuffix}`} defaultValue="">
          <option value="">Chọn ngân hàng</option>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`refund-account-${idSuffix}`}>Số tài khoản</Label>
        <Input id={`refund-account-${idSuffix}`} inputMode="numeric" placeholder="VD: 0123456789" />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`refund-holder-${idSuffix}`}>Tên chủ tài khoản</Label>
        <Input id={`refund-holder-${idSuffix}`} placeholder="VIẾT HOA, KHÔNG DẤU" />
      </div>
      <label
        htmlFor={`refund-remember-${idSuffix}`}
        className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold"
      >
        <Checkbox id={`refund-remember-${idSuffix}`} defaultChecked />
        Lưu cho lần sau
      </label>
      <DialogFooter className="pt-0">
        <DialogClose render={<Button variant="outline" className="text-[15px]" />}>
          Thôi, giữ đơn
        </DialogClose>
        <Button className="grow-[1.2] text-[15px]">Hủy &amp; hoàn tiền</Button>
      </DialogFooter>
    </>
  );
}

/** Còn một đơn chờ thanh toán nên chưa đặt được mâm mới (Dialog). */
export function PendingOrderBody() {
  return (
    <>
      <DialogHeader>
        <IconBadge icon="clock" tone="men-lam" />
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogTitle>Bạn còn một đơn chưa thanh toán</DialogTitle>
      <DialogDescription>
        Đơn <strong className="text-ink">CMB4R8KZ</strong> đang chờ chuyển khoản. Thanh toán hoặc
        hủy đơn đó trước khi đặt mâm mới nhé.
      </DialogDescription>
      <DialogFooter>
        <Button variant="outline">Hủy đơn cũ</Button>
        <Button>Đi thanh toán</Button>
      </DialogFooter>
    </>
  );
}

/** Một món vừa hết suất đúng lúc đặt (Dialog). */
export function SoldOutBody() {
  return (
    <>
      <div className="flex items-center gap-3">
        <IconBadge icon="bowlSad" tone="lua-bg" />
        <span className="-rotate-4 font-hand text-4xl leading-none text-son">Ối!</span>
      </div>
      <DialogTitle>Cá kho riềng vừa hết suất</DialogTitle>
      <DialogDescription>
        Có người nhanh tay hơn mất rồi. Mâm của bạn đã bỏ 1 suất cá kho riềng, tổng mới là{' '}
        <strong className="text-ink">84.000đ</strong>.
      </DialogDescription>
      <DialogFooter className="pt-2">
        <DialogClose render={<Button variant="outline" />}>Xem lại mâm</DialogClose>
        <Button>Đặt luôn</Button>
      </DialogFooter>
    </>
  );
}

interface TrayRowProps {
  name: string;
  price: string;
  portions: number;
}

function ignore(): void {}

function TrayRow({ name, price, portions }: TrayRowProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex flex-col leading-tight">
        <span className="font-bold">{name}</span>
        <span className="text-[13px] text-ink-muted">{price}</span>
      </span>
      <Stepper
        value={portions}
        onChange={ignore}
        itemName={name}
        max={10}
        className="gap-px p-px shadow-none"
      />
    </div>
  );
}

/** "Mâm của bạn" trên mobile, trượt từ dưới lên (Sheet). */
export function TraySheetBody({ idSuffix }: DemoBodyProps) {
  return (
    <>
      <SheetHeader>
        <SheetTitle>Mâm của bạn</SheetTitle>
        <Chip tone="nui">3/10 suất</Chip>
      </SheetHeader>
      <TrayRow name="Thịt rang cháy cạnh" price="40.000đ" portions={1} />
      <TrayRow name="Gà rang gừng" price="42.000đ" portions={2} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`tray-note-${idSuffix}`} variant="hand" className="text-lg sm:text-lg">
          Ghi chú (đặt hộ ai?)
        </Label>
        <Input id={`tray-note-${idSuffix}`} placeholder="VD: 1 suất gà đặt hộ chị Hà" />
      </div>
      <SheetFooter>
        <span className="font-display text-[26px] font-extrabold text-son tabular-nums">
          124.000đ
        </span>
        <Button className="h-[50px] text-[17px]">Đặt cơm thôi!</Button>
      </SheetFooter>
    </>
  );
}
