import { useState } from 'react';
import { IconButton } from '@client/components/admin/IconButton';
import { copyText } from '@client/components/order/browser-actions';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import {
  REFUND_REASON_LABELS,
  refundQrUrl,
  refundTarget,
  refundTransferContent,
  type PendingRefund,
} from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { SimulatedChip } from './OrdersParts';
import {
  accountLine,
  formatVnDateTime,
  refundDoneLabel,
  refundQrMode,
  refundSource,
  refundWho,
} from './orders-view';

const QR_BOX_CLASS =
  'flex size-48 flex-none flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border-2 bg-white text-center sm:size-[152px]';

interface RefundQrProps {
  url: string;
  alt: string;
}

/**
 * QR VietQR để quét chuyển hoàn (bấm để mở ảnh lớn). Tải lỗi thì báo và cho thử lại; admin vẫn
 * chuyển tay được theo dòng tài khoản. Nơi dùng đặt `key={url}` để đổi khoản là tải lại từ đầu.
 */
function RefundQr({ url, alt }: RefundQrProps) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (failed) {
    return (
      <div role="alert" className={cn(QR_BOX_CLASS, 'border-ink p-2 text-[12.5px] text-ink-soft')}>
        <Icon name="alert" className="size-6 text-son" />
        Chưa tải được QR, chuyển tay theo tài khoản bên cạnh nhé.
        <Button
          variant="text"
          className="min-h-9 text-[13px]"
          onClick={() => {
            setAttempt((count) => count + 1);
            setFailed(false);
          }}
        >
          Thử lại
        </Button>
      </div>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${alt} (mở ảnh lớn)`}
      className={cn(QR_BOX_CLASS, 'border-ink')}
    >
      <img
        key={attempt}
        src={url}
        alt={alt}
        width={152}
        height={152}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="block size-full object-contain"
      />
    </a>
  );
}

/** Dòng giả lập: không đưa QR, để không ai lỡ quét chuyển tiền thật. */
function SimulatedQrPlaceholder() {
  return (
    <div
      className={cn(
        QR_BOX_CLASS,
        'border-dashed border-son bg-danger-bg p-3 text-[12.5px] font-bold text-son-dark',
      )}
    >
      <Icon name="alert" className="size-7" />
      Giả lập · không có QR, không chuyển tiền
    </div>
  );
}

function AccountInfo({ refund }: { refund: PendingRefund }) {
  const target = refundTarget(refund);
  if (!target) {
    return (
      <span className="self-start rounded-md border-2 border-dashed border-ink-faint px-3 py-1.5 text-[13.5px] font-bold text-ink-muted">
        Chưa có tài khoản · nhắn người đặt
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold break-words">
      {accountLine(target.account)}
      {target.source === 'profile' && (
        <span className="text-[12.5px] font-normal text-ink-muted">Lấy từ hồ sơ hiện tại</span>
      )}
    </span>
  );
}

function TransferContent({ content }: { content: string }) {
  async function copy(): Promise<void> {
    const copied = await copyText(content);
    showToast(
      copied
        ? { kind: 'success', icon: 'copy', title: `Đã chép "${content}"` }
        : { kind: 'error', title: 'Chưa chép được, bạn chép tay nhé.' },
    );
  }
  return (
    <span className="flex items-center gap-1 text-[13.5px] text-ink-soft">
      Nội dung CK:
      <code className="rounded-xs bg-paper px-1.5 py-px font-mono text-ink">{content}</code>
      <IconButton
        icon="copy"
        label={`Chép nội dung chuyển khoản ${content}`}
        onClick={() => void copy()}
      />
    </span>
  );
}

interface RefundRowProps {
  refund: PendingRefund;
  onDone: (refund: PendingRefund, trigger: HTMLElement) => void;
}

/** Một khoản cần hoàn (mockup AdminDonHang): QR, người nhận, số tiền, lý do, tài khoản, nút. */
export function RefundRow({ refund, onDone }: RefundRowProps) {
  const who = refundWho(refund);
  const amount = formatVnd(refund.amount);
  const content = refundTransferContent(refund);
  const mode = refundQrMode(refund);
  const qrUrl = refundQrUrl(refund);
  const meta = [
    REFUND_REASON_LABELS[refund.reason],
    refundSource(refund),
    `tạo ${formatVnDateTime(refund.createdAt)}`,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-[18px] gap-y-3 border-b-[1.5px] border-dashed border-line-dash px-4 py-4 last:border-b-0 sm:px-[18px]">
      {mode === 'simulated' && <SimulatedQrPlaceholder />}
      {mode === 'qr' && qrUrl && (
        <RefundQr
          key={qrUrl}
          url={qrUrl}
          alt={`QR chuyển hoàn ${amount} cho ${who}, nội dung ${content}`}
        />
      )}
      <div className="flex min-w-[220px] flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-extrabold">
          <span>
            {who} · <span className="font-display text-son-dark">{amount}</span>
          </span>
          {mode === 'simulated' && <SimulatedChip />}
        </span>
        <span className="text-[13.5px] text-ink-muted">{meta.join(' · ')}</span>
        {refund.note && <span className="text-[13.5px]">Ghi chú: {refund.note}</span>}
        {mode === 'simulated' ? (
          <span className="text-[13.5px] font-semibold text-son-dark">
            Tiền giả lập: không có tài khoản nhận, không có nội dung chuyển khoản.
          </span>
        ) : (
          <>
            <AccountInfo refund={refund} />
            <TransferContent content={content} />
          </>
        )}
      </div>
      <Button
        size="sm"
        aria-label={refundDoneLabel(refund)}
        className="rounded-lg border-2 bg-nui font-body font-extrabold shadow-sm"
        onClick={(event) => onDone(refund, event.currentTarget)}
      >
        Đã hoàn
      </Button>
    </li>
  );
}
