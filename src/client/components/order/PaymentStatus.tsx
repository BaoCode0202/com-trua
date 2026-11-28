import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@client/components/ui/button';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Icon, type IconName } from '@client/components/ui/icon';
import { HOME_PATH } from '@client/lib/login-intent';
import type { PaymentPhase } from '@client/lib/payments/payment-view';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { underpaidTitle } from './payment-copy';

export interface PaymentStatusProps {
  phase: PaymentPhase;
  code: string;
  paidAmount: number;
  due: number;
  /** Đơn hết hạn mà mâm còn mở: có nút "Đặt lại mâm này". */
  canReorder: boolean;
  onReorder: () => void;
}

type Tone = 'waiting' | 'underpaid' | 'expired' | 'cancelled';

const TONE_CLASS: Readonly<Record<Tone, { box: string; badge: string }>> = {
  waiting: { box: 'bg-nui-bg shadow-nui', badge: 'bg-nui text-paper-raised' },
  underpaid: { box: 'bg-lua-bg shadow-lua-dark', badge: 'bg-lua text-ink' },
  expired: { box: 'bg-danger-bg shadow-son', badge: 'bg-son text-paper-raised' },
  cancelled: { box: 'bg-paper-deep shadow-ink', badge: 'bg-ink text-paper-raised' },
};

interface StatusCopy {
  tone: Tone;
  icon: IconName | 'dots';
  title: string;
  /** Câu dài cho desktop. */
  detail: string;
  /** Câu ngắn cho thanh dưới cùng ở mobile. */
  short: { title: string; detail: string };
}

function statusCopy({ phase, code, paidAmount, due }: PaymentStatusProps): StatusCopy | null {
  if (phase === 'waiting') {
    return {
      tone: 'waiting',
      icon: 'dots',
      title: 'Đang chờ tiền về…',
      detail: 'Chuyển xong là trang này tự chuyển sang màn thành công, không cần bấm gì cả.',
      short: { title: 'Đang chờ tiền về…', detail: 'Chuyển xong là tự xác nhận.' },
    };
  }
  if (phase === 'underpaid') {
    return {
      tone: 'underpaid',
      icon: 'alert',
      title: underpaidTitle(paidAmount, due),
      detail: `Quét lại mã QR, số tiền đã đổi thành ${formatVnd(due)}. Nhớ giữ nguyên nội dung ${code} nhé.`,
      short: {
        title: `Còn thiếu ${formatVnd(due)}`,
        detail: `Đã nhận ${formatVnd(paidAmount)}. Quét lại mã để chuyển nốt.`,
      },
    };
  }
  if (phase === 'expired') {
    return {
      tone: 'expired',
      icon: 'clock',
      title: 'Mã QR đã hết hạn',
      detail:
        'Suất đã được trả lại mâm. Lỡ chuyển khoản rồi thì đừng lo, tiền sẽ được hoàn lại cho bạn.',
      short: { title: 'Mã đã hết hạn', detail: 'Lỡ chuyển rồi thì tiền sẽ được hoàn.' },
    };
  }
  if (phase === 'cancelled') {
    return {
      tone: 'cancelled',
      icon: 'xCircle',
      title: 'Đơn này đã hủy',
      detail: 'Suất đã được trả lại mâm cho mọi người.',
      short: { title: 'Đơn này đã hủy', detail: 'Suất đã được trả lại mâm.' },
    };
  }
  return null;
}

const DOT_DELAYS = ['', '[animation-delay:0.15s]', '[animation-delay:0.3s]'] as const;

/** Ba chấm trắng nhảy trong huy hiệu "Đang chờ tiền về…" (ThanhToan). */
function WaitingDots({ small }: { small?: boolean }) {
  return (
    <span aria-hidden="true" className="flex gap-1 [--dot-lift:-3px]">
      {DOT_DELAYS.map((delay) => (
        <span
          key={delay}
          className={cn(
            'animate-dot rounded-full bg-paper-raised',
            small ? 'size-[5px]' : 'size-1.5',
            delay,
          )}
        />
      ))}
    </span>
  );
}

function StatusBadge({
  icon,
  tone,
  small,
}: {
  icon: StatusCopy['icon'];
  tone: Tone;
  small?: boolean;
}) {
  return (
    <span
      className={cn(
        'flex flex-none items-center justify-center rounded-full border-2 border-ink',
        small ? 'size-10' : 'size-[46px]',
        TONE_CLASS[tone].badge,
      )}
    >
      {icon === 'dots' ? (
        <WaitingDots small={small} />
      ) : (
        <Icon name={icon} className={small ? 'size-5' : 'size-6'} />
      )}
    </span>
  );
}

function ExpiredAction({
  canReorder,
  onReorder,
  compact,
}: Pick<PaymentStatusProps, 'canReorder' | 'onReorder'> & { compact?: boolean }) {
  if (canReorder) {
    return (
      <Button
        onClick={onReorder}
        className={
          compact
            ? 'h-[46px] flex-none rounded-lg border-2 px-3.5 text-[15px]'
            : 'h-[46px] rounded-xl text-[17px]'
        }
      >
        {compact ? 'Đặt lại' : 'Đặt lại mâm này'}
      </Button>
    );
  }
  if (compact) return null;
  return (
    <p className="m-0 font-hand text-xl text-danger-ink">
      Mâm hôm nay đã chốt rồi, hẹn bạn trưa mai nhé!
    </p>
  );
}

function CancelledAction() {
  return (
    <Link to={HOME_PATH} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
      Về mâm hôm nay
    </Link>
  );
}

function StatusShell({
  tone,
  className,
  children,
}: {
  tone: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3.5 border-[2.5px] border-ink',
        TONE_CLASS[tone].box,
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Thẻ trạng thái bên phải mã QR (desktop, ThanhToan). Mobile dùng PaymentStatusBar. */
export function PaymentStatusCard(props: PaymentStatusProps) {
  const copy = statusCopy(props);
  if (!copy) return null;
  return (
    <StatusShell tone={copy.tone} className="hidden rounded-4xl px-5 py-[18px] shadow-lg sm:flex">
      <StatusBadge icon={copy.icon} tone={copy.tone} />
      <div className="flex flex-col items-start gap-2.5">
        <span className="flex flex-col gap-0.5">
          <span className="font-display text-[22px] leading-[1.2] font-extrabold">
            {copy.title}
          </span>
          <span className="text-[15px] text-ink-soft">{copy.detail}</span>
        </span>
        {copy.tone === 'expired' && <ExpiredAction {...props} />}
        {copy.tone === 'cancelled' && <CancelledAction />}
      </div>
    </StatusShell>
  );
}

/** Thanh trạng thái dính đáy màn hình ở mobile (ThanhToanMobile). */
export function PaymentStatusBar(props: PaymentStatusProps) {
  const copy = statusCopy(props);
  if (!copy) return null;
  return (
    <div className="sticky bottom-3.5 z-30 mx-3 mt-2 sm:hidden">
      <StatusShell
        tone={copy.tone}
        className="items-center gap-3 rounded-[20px] px-3.5 py-3 shadow-lg shadow-ink"
      >
        <StatusBadge icon={copy.icon} tone={copy.tone} small />
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="font-display text-lg font-extrabold">{copy.short.title}</span>
          <span className="text-[13px] text-ink-soft">{copy.short.detail}</span>
        </span>
        {copy.tone === 'expired' && <ExpiredAction {...props} compact />}
      </StatusShell>
    </div>
  );
}
