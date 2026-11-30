import { useState } from 'react';
import { useMediaQuery } from '@client/hooks/useMediaQuery';
import { Seal } from '@client/components/brand/Seal';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { Button } from '@client/components/ui/button';
import { CardBand } from '@client/components/ui/card';
import { Icon } from '@client/components/ui/icon';
import { formatCountdown } from '@client/lib/countdown';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { isAwaitingPayment, type PaymentPhase } from '@client/lib/payments/payment-view';
import { showToast, type ToastOptions } from '@client/lib/toast';
import { formatVnd } from '@shared/money';
import { saveImage, type SaveImageResult } from './browser-actions';
import { deadlineCaption, deadlineProgress } from './payment-copy';
import { QrImage } from './QrImage';

interface QrCardProps {
  order: OrderView;
  phase: PaymentPhase;
  now: Date;
  /** Ảnh VietQR với số còn phải chuyển; null khi quán chưa cài tài khoản nhận tiền. */
  qrUrl: string | null;
  due: number;
  /** Nội dung chuyển khoản trong QR (VietinBank: "SEVQR <mã đơn>"). */
  content: string;
}

const WIDE_QUERY = '(min-width: 640px)';

function DeadlineBar({ order, now }: Pick<QrCardProps, 'order' | 'now'>) {
  const progress = deadlineProgress(order.paymentExpiresAt, now);
  return (
    <div className="hidden w-full flex-col gap-1.5 sm:flex">
      <div
        role="progressbar"
        aria-label="Thời gian còn lại của mã QR"
        aria-valuemin={0}
        aria-valuemax={progress.secondsTotal}
        aria-valuenow={progress.secondsLeft}
        aria-valuetext={`còn ${formatCountdown(order.paymentExpiresAt, now)}`}
        className="h-3 overflow-hidden rounded-full border-2 border-ink bg-skeleton"
      >
        <div className="h-full bg-nui" style={{ width: `${progress.percent}%` }} />
      </div>
      <span className="text-center text-[13.5px] text-ink-muted">
        {deadlineCaption(order.paymentExpiresAt, order.menuClosesAt)}
      </span>
    </div>
  );
}

const SAVE_QR_TOASTS: Readonly<Record<SaveImageResult, ToastOptions>> = {
  downloaded: {
    kind: 'success',
    title: 'Đã lưu ảnh QR',
    description: 'Mở app ngân hàng, chọn quét ảnh từ thư viện nhé.',
  },
  opened: {
    kind: 'info',
    title: 'Ảnh QR đã mở ở thẻ mới',
    description: 'Nhấn giữ ảnh để lưu vào máy, rồi quét từ app ngân hàng nhé.',
  },
  failed: {
    kind: 'error',
    title: 'Chưa lưu được ảnh QR',
    description: 'Bạn chụp màn hình mã QR rồi quét từ thư viện ảnh nhé.',
  },
};

function useSaveQr(qrUrl: string | null, code: string) {
  const [isSaving, setIsSaving] = useState(false);
  async function save(): Promise<void> {
    if (!qrUrl) return;
    setIsSaving(true);
    const result = await saveImage(qrUrl, `com-trua-${code}.png`);
    setIsSaving(false);
    showToast(SAVE_QR_TOASTS[result]);
  }
  return { isSaving, save };
}

function TimerChip({ order, phase, now }: Pick<QrCardProps, 'order' | 'phase' | 'now'>) {
  if (phase === 'expired') {
    return (
      <span className="rounded-full bg-paper-raised px-3 py-1 text-sm font-extrabold text-son-dark">
        đã hết hạn
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-paper-raised px-3 py-1 font-body text-sm font-extrabold text-nui-dark tabular-nums">
      <Icon name="clock" className="size-[15px]" />
      còn {formatCountdown(order.paymentExpiresAt, now)}
    </span>
  );
}

/** Thẻ "Mã QR thanh toán" (ThanhToan, ThanhToanMobile). */
export function QrCard({ order, phase, now, qrUrl, due, content }: QrCardProps) {
  const { isSaving, save } = useSaveQr(qrUrl, order.code);
  // Mobile: nút chính màu son "Lưu ảnh QR"; desktop: nút viền "Tải ảnh QR" (hai mockup).
  const isWide = useMediaQuery(WIDE_QUERY);
  const isExpired = phase === 'expired';
  const alt = `Mã QR chuyển khoản ${formatVnd(due)}, nội dung ${content}`;

  return (
    <section
      aria-labelledby="qr-title"
      className="w-full min-w-0 flex-[1_1_420px] overflow-hidden rounded-[22px] border-[2.5px] border-ink bg-paper-raised shadow-lg sm:max-w-[500px] sm:rounded-[26px] sm:shadow-[7px_7px_0_var(--color-ink)]"
    >
      <CardBand className="px-5 py-3.5 text-[21px] max-sm:sr-only">
        <h2 id="qr-title" className="m-0 font-display text-[21px] font-extrabold">
          Mã QR thanh toán
        </h2>
        <TimerChip order={order} phase={phase} now={now} />
      </CardBand>
      <SongNuoc base="raised" className="hidden sm:block" />
      <div className="flex flex-col items-center gap-3 p-4 sm:gap-[18px] sm:px-[26px] sm:pt-[22px] sm:pb-[26px]">
        <div className="relative size-[196px] rounded-[14px] border-[2.5px] border-ink bg-white p-3 shadow-md shadow-nui sm:size-[300px] sm:rounded-3xl sm:p-[18px] sm:shadow-lg sm:shadow-nui">
          {qrUrl && <QrImage key={qrUrl} url={qrUrl} alt={alt} />}
          {isExpired && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-paper/90 sm:rounded-2xl">
              <Seal
                rotate={-10}
                shadow="md"
                className="rounded-sm px-3 py-1 font-display text-xl font-extrabold [--seal-gap:4px] sm:px-[18px] sm:py-2 sm:text-[26px]"
              >
                HẾT HẠN
              </Seal>
            </div>
          )}
        </div>
        {isAwaitingPayment(phase) && <DeadlineBar order={order} now={now} />}
        {!isExpired && qrUrl && (
          <>
            <p className="m-0 text-center font-hand text-lg leading-tight text-ink-soft sm:hidden">
              Đang dùng điện thoại? Lưu ảnh QR rồi mở app ngân hàng, chọn quét ảnh từ thư viện nhé.
            </p>
            <Button
              variant={isWide ? 'outline' : 'primary'}
              isBusy={isSaving}
              busyLabel="Đang lưu ảnh…"
              onClick={() => void save()}
              className={
                isWide
                  ? 'h-[46px] rounded-full border-2 px-5 font-body text-[15px] font-bold shadow-sm'
                  : 'w-full rounded-xl border-[2.5px] text-[17px]'
              }
            >
              <Icon name="download" strokeWidth={2.4} className="size-[18px]" />
              {isWide ? 'Tải ảnh QR' : 'Lưu ảnh QR'}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
