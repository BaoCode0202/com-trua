import { Icon, type IconName } from '@client/components/ui/icon';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { formatVnClock } from '@shared/time';
import type { JourneyState, JourneyStep } from './payment-copy';
import { SwapDetailNote } from './SwapDetailNote';

// Hành trình mâm cơm và phiếu cơm của trang thành công (ThanhCong, ThanhCongMobile).

const STEP_STYLE: Readonly<
  Record<JourneyState, { circle: string; icon: IconName; iconClass: string }>
> = {
  done: { circle: 'border-solid border-ink bg-nui', icon: 'check', iconClass: 'text-paper-raised' },
  next: { circle: 'border-dashed border-ink bg-lua-bg', icon: 'clock', iconClass: 'text-ink' },
  later: {
    circle: 'border-dashed border-ink-faint bg-paper-raised',
    icon: 'bowl',
    iconClass: 'text-ink-muted',
  },
};

/** Nhãn ngắn ở mobile, như ThanhCongMobile ("Cơm tới" thay cho "Cơm tới văn phòng"). */
const SHORT_LABEL: Readonly<Record<string, string>> = { 'Cơm tới văn phòng': 'Cơm tới' };

const STATE_TEXT: Readonly<Record<JourneyState, string>> = {
  done: 'đã xong',
  next: 'sắp tới',
  later: 'chưa tới',
};

export function SuccessJourney({ steps }: { steps: JourneyStep[] }) {
  return (
    <section
      aria-labelledby="journey-title"
      className="rounded-3xl border-2 border-ink bg-paper-raised px-2.5 py-3 shadow-md sm:rounded-6xl sm:border-[2.5px] sm:px-7 sm:py-6 sm:shadow-2xl"
    >
      <h2
        id="journey-title"
        className="m-0 mb-2.5 ml-1 font-display text-[17px] font-extrabold sm:mb-[18px] sm:ml-0 sm:text-2xl"
      >
        Hành trình mâm cơm
      </h2>
      <ol className="m-0 grid list-none grid-cols-4 gap-1 p-0 sm:grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] sm:gap-4">
        {steps.map((step) => {
          const style = STEP_STYLE[step.state];
          return (
            <li
              key={step.label}
              className="flex flex-col items-center gap-1 text-center sm:flex-row sm:gap-3 sm:text-left"
            >
              <span
                className={cn(
                  'flex size-9 flex-none items-center justify-center rounded-full border-2 sm:size-12 sm:border-[2.5px]',
                  style.circle,
                )}
              >
                <Icon
                  name={style.icon}
                  strokeWidth={step.state === 'done' ? 3 : 2.4}
                  className={cn('size-[18px] sm:size-6', style.iconClass)}
                />
              </span>
              <span className="flex flex-col leading-tight sm:leading-[1.25]">
                <span className="text-[12.5px] font-extrabold sm:text-base">
                  <span className="sm:hidden">{SHORT_LABEL[step.label] ?? step.label}</span>
                  <span className="hidden sm:inline">{step.label}</span>
                  <span className="sr-only"> ({STATE_TEXT[step.state]})</span>
                </span>
                <span className="text-xs text-ink-muted sm:text-sm">{step.detail}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Phiếu cơm: món, phí dịch vụ (nếu có), "Đã thanh toán · chuyển khoản QR", tổng. */
export function SuccessReceipt({ order }: { order: OrderView }) {
  return (
    <section
      aria-labelledby="receipt-title"
      className="flex min-w-0 flex-[999_1_460px] flex-col gap-3 rounded-3xl border-2 border-ink bg-paper-raised px-4 py-4 shadow-md sm:gap-3.5 sm:rounded-6xl sm:border-[2.5px] sm:px-[26px] sm:py-[22px] sm:shadow-2xl"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="receipt-title" className="m-0 font-display text-xl font-extrabold sm:text-2xl">
          Phiếu cơm
        </h2>
        <span className="font-display text-lg font-extrabold tracking-[0.06em] text-ink-muted">
          {order.code}
        </span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {order.lines.map((line) => (
          <li key={line.id} className="flex flex-col gap-0.5">
            <span className="flex items-baseline gap-2.5">
              <span className="font-semibold">{line.dishName}</span>
              <span className="font-hand text-[21px] leading-none text-son-dark">x{line.qty}</span>
              <span
                aria-hidden="true"
                className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-line-dash"
              />
              <span className="font-bold whitespace-nowrap tabular-nums">
                {formatVnd(line.unitPrice * line.qty)}
              </span>
            </span>
            <SwapDetailNote line={line} />
          </li>
        ))}
      </ul>
      {order.serviceFee > 0 && (
        <span className="flex items-baseline justify-between gap-3 text-[15px]">
          <span className="font-semibold text-ink-soft">Phí dịch vụ</span>
          <span className="font-bold tabular-nums">{formatVnd(order.serviceFee)}</span>
        </span>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-line-dash pt-3">
        <span className="flex items-center gap-2 font-bold text-nui-dark">
          <Icon name="checkCircle" strokeWidth={2.6} className="size-5 text-nui" />
          Đã thanh toán · chuyển khoản QR
        </span>
        <span className="font-display text-[26px] leading-none font-extrabold text-son tabular-nums sm:text-[30px]">
          {formatVnd(order.total)}
        </span>
      </div>
    </section>
  );
}

/** Thẻ vàng "Ghi chú của bạn" cạnh phiếu cơm; không có ghi chú thì vẫn nhắc hủy ở "Đơn của tôi". */
export function SuccessNote({ order }: { order: OrderView }) {
  return (
    <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 rounded-3xl border-2 border-ink bg-lua-bg px-4 py-4 shadow-md sm:gap-3.5 sm:rounded-6xl sm:border-[2.5px] sm:px-6 sm:py-[22px] sm:shadow-2xl">
      <span className="font-hand text-[22px] leading-tight">Ghi chú của bạn</span>
      <span className="font-semibold">{order.note ?? 'Không có ghi chú.'}</span>
      <span className="mt-auto text-sm leading-[1.55] text-lua-ink">
        Đổi ý? Vào &quot;Đơn của tôi&quot; để hủy trước {formatVnClock(order.menuClosesAt)}, tiền sẽ
        hoàn về tài khoản bạn khai báo
        {order.serviceFee > 0 ? ` (trừ phí dịch vụ ${formatVnd(order.serviceFee)})` : ''}.
      </span>
    </div>
  );
}
