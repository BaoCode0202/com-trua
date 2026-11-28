import { useRef, useState } from 'react';
import { Button } from '@client/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@client/components/ui/dialog';
import { IconBadge } from '@client/components/ui/icon-badge';
import { formatVnd } from '@shared/money';
import { firstConnected, MY_ORDERS_TITLE_ID } from './my-orders-focus';
import { RefundAccountForm } from './RefundAccountForm';

interface RefundAccountBannerProps {
  /** Hiện băng nhắc (chưa lưu tài khoản). Hộp vẫn được giữ để đóng êm sau khi lưu xong. */
  isVisible: boolean;
  /** Tiền đang chờ hoàn mà chưa có tài khoản nhận (0 = không có). */
  pendingRefundAmount: number;
}

/**
 * Băng vàng "Chưa lưu tài khoản nhận hoàn" trên mobile (DonCuaToiMobile): thẻ tài khoản nằm tận
 * cuối trang nên "Lưu ngay" mở form trong hộp thoại. Từ `lg` cột phải đã có thẻ nên không hiện.
 */
export function RefundAccountBanner({ isVisible, pendingRefundAmount }: RefundAccountBannerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      {isVisible && (
        <div className="flex items-center gap-2.5 rounded-xl border-2 border-ink bg-lua-bg px-3 py-2.5 lg:hidden">
          <p className="m-0 flex-1 text-[13.5px] leading-[1.35] text-lua-ink">
            <strong className="text-ink">Chưa lưu tài khoản nhận hoàn.</strong>{' '}
            {pendingRefundAmount > 0
              ? `Bạn đang có ${formatVnd(pendingRefundAmount)} chờ hoàn, lưu ngay để nhận lại tiền nhé.`
              : 'Lưu sẵn để lỡ hủy đơn đã trả thì nhận lại tiền nhanh hơn.'}
          </p>
          <Button
            ref={buttonRef}
            variant="outline"
            size="sm"
            className="rounded-lg border-2 px-3 font-body text-[13.5px] shadow-none"
            onClick={() => setIsOpen(true)}
          >
            Lưu ngay
          </Button>
        </div>
      )}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent
          className="gap-2.5 p-[18px] pb-5"
          finalFocus={() => firstConnected(buttonRef.current, [MY_ORDERS_TITLE_ID])}
        >
          <div className="flex items-center gap-3">
            <IconBadge icon="bank" tone="nui" size="md" />
            <DialogTitle className="text-xl">Tài khoản nhận hoàn</DialogTitle>
          </div>
          <DialogDescription className="text-sm">
            Lỡ hủy đơn đã trả thì tiền về tài khoản này nhé.
          </DialogDescription>
          <RefundAccountForm
            account={null}
            idPrefix="refund-banner"
            onSaved={() => setIsOpen(false)}
            onCancel={() => setIsOpen(false)}
            cancelLabel="Để sau"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
