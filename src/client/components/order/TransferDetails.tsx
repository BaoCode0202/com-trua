import type { ReactNode } from 'react';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import type { PaymentAccount } from '@client/lib/payments/payment-account';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { copyText } from './browser-actions';

interface CopyButtonProps {
  /** Tên thứ được chép, VD "số tài khoản": thành nhãn "Chép số tài khoản" và toast "Đã chép …". */
  what: string;
  value: string;
  className?: string;
}

function CopyButton({ what, value, className }: CopyButtonProps) {
  async function copy(): Promise<void> {
    const copied = await copyText(value);
    showToast(
      copied
        ? { kind: 'info', icon: 'copy', title: `Đã chép ${what}` }
        : {
            kind: 'warning',
            title: 'Chưa chép được',
            description: 'Bạn nhấn giữ chữ để chép tay nhé.',
          },
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Chép ${what}`}
      onClick={() => void copy()}
      className={cn('rounded-md border-2 bg-paper px-3 font-body text-[13px] font-bold', className)}
    >
      <Icon name="copy" strokeWidth={2.2} className="size-[15px]" />
      Chép
    </Button>
  );
}

interface DetailRowProps {
  label: string;
  value: ReactNode;
  copy?: { what: string; value: string };
}

/** Một dòng thông tin: nhãn và giá trị (mobile xếp chồng, desktop hai bên), nút "Chép" bên phải. */
function DetailRow({ label, value, copy }: DetailRowProps) {
  return (
    <div className="flex min-h-[54px] items-center justify-between gap-3 border-b-2 border-dashed border-line-dash py-1.5 sm:min-h-[52px]">
      <span className="flex min-w-0 flex-1 flex-col leading-tight sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <span className="text-[12.5px] text-ink-muted sm:text-sm">{label}</span>
        <span className="min-w-0 font-bold break-words tabular-nums">{value}</span>
      </span>
      {copy && <CopyButton what={copy.what} value={copy.value} />}
    </div>
  );
}

interface TransferDetailsProps {
  account: PaymentAccount;
  /** Nội dung chuyển khoản (VietinBank: "SEVQR <mã đơn>", transfer-content.ts). */
  content: string;
  due: number;
}

/** "Hoặc chuyển khoản tay" (ThanhToan): phòng khi ảnh QR không tải được hoặc không quét được. */
export function TransferDetails({ account, content, due }: TransferDetailsProps) {
  return (
    <section
      aria-labelledby="bank-title"
      className="flex flex-col rounded-[20px] border-[2.5px] border-ink bg-paper-raised px-3.5 py-1.5 shadow-lg sm:rounded-5xl sm:px-[22px] sm:py-5 sm:shadow-xl"
    >
      <h2
        id="bank-title"
        className="m-0 mt-2 mb-1 font-display text-lg font-extrabold sm:mt-0 sm:mb-2 sm:text-[22px]"
      >
        Hoặc chuyển khoản tay
      </h2>
      <DetailRow label="Ngân hàng" value={account.bankName ?? `Mã ngân hàng ${account.bankBin}`} />
      <DetailRow
        label="Số tài khoản"
        value={account.accountNo}
        copy={{ what: 'số tài khoản', value: account.accountNo }}
      />
      {account.accountName && <DetailRow label="Chủ tài khoản" value={account.accountName} />}
      <DetailRow
        label="Số tiền"
        value={
          <span className="font-display text-xl font-extrabold text-son sm:text-[22px]">
            {formatVnd(due)}
          </span>
        }
        copy={{ what: 'số tiền', value: String(due) }}
      />
      <div className="mt-3 mb-2 flex flex-col gap-2 rounded-xl border-2 border-ink bg-lua-bg px-3 py-3 sm:mb-0 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-center sm:gap-3">
            <span className="text-[12.5px] text-lua-ink sm:text-sm">Nội dung chuyển khoản</span>
            <span className="font-display text-[21px] font-extrabold tracking-[0.06em] sm:text-[26px]">
              {content}
            </span>
          </span>
          <CopyButton what="nội dung chuyển khoản" value={content} className="bg-paper-raised" />
        </div>
        <span className="font-hand text-[19px] leading-tight text-lua-ink">
          Giữ nguyên nội dung này nhé, gõ sai là hệ thống không nhận ra đâu!
        </span>
      </div>
    </section>
  );
}
