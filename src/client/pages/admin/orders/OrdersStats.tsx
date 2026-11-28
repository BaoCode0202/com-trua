import { boardStats, type OrdersBoard } from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';

interface OrdersStatsProps {
  /** undefined khi đang tải hoặc tải lỗi. */
  board: OrdersBoard | undefined;
  refunds: number | undefined;
  transactions: number | undefined;
}

interface StatProps {
  label: string;
  value: string;
  /** Màu nền khi có việc cần làm (mockup: vàng lúa cho hoàn tiền, đỏ nhạt cho giao dịch lạ). */
  tone?: 'plain' | 'warn' | 'danger';
}

const TONE_CLASS = {
  plain: { box: 'bg-paper-raised', label: 'text-ink-muted' },
  warn: { box: 'bg-lua-bg', label: 'text-lua-ink' },
  danger: { box: 'bg-danger-bg', label: 'text-danger-ink' },
} as const;

function Stat({ label, value, tone = 'plain' }: StatProps) {
  return (
    <div className={cn('rounded-xl border-2 border-ink px-4 py-3', TONE_CLASS[tone].box)}>
      <dt className={cn('text-[13px]', TONE_CLASS[tone].label)}>{label}</dt>
      <dd className="m-0 font-display text-[26px] leading-tight font-extrabold tabular-nums sm:text-[28px]">
        {value}
      </dd>
    </div>
  );
}

const UNKNOWN = '—';
const show = (value: number | undefined, format: (value: number) => string = String) =>
  value === undefined ? UNKNOWN : format(value);

/** Năm ô số liệu đầu trang. Hai ô việc tồn chỉ tô màu khi còn việc. */
export function OrdersStats({ board, refunds, transactions }: OrdersStatsProps) {
  const stats = board ? boardStats(board.orders) : undefined;
  return (
    <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3 sm:gap-3.5">
      <Stat label="Đơn đã trả" value={show(stats?.paidOrders)} />
      <Stat label="Tổng suất" value={show(stats?.portions)} />
      <Stat label="Tiền đã nhận" value={show(stats?.received, formatVnd)} />
      <Stat label="Cần hoàn tiền" value={show(refunds)} tone={refunds ? 'warn' : 'plain'} />
      <Stat
        label="Giao dịch chưa khớp"
        value={show(transactions)}
        tone={transactions ? 'danger' : 'plain'}
      />
    </dl>
  );
}
