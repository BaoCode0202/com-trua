import { Icon, type IconName } from '@client/components/ui/icon';
import { IconBadge, type BadgeTone } from '@client/components/ui/icon-badge';
import { Skeleton } from '@client/components/ui/skeleton';
import type { OrderStatus } from '@shared/order-api';
import { cn } from '@client/lib/utils';

// Mảnh dùng chung giữa các tab của /admin/orders.

interface SimulatedChipProps {
  /** `short`: chỉ "Giả lập" (bảng Phát cơm). `full`: kèm lời dặn không chuyển tiền thật. */
  size?: 'short' | 'full';
  className?: string;
}

/**
 * Tiền từ giao dịch giả lập (sepay_id < 0, scripts/sepay-simulate.mjs). Phải thật nổi để không ai
 * chuyển tiền thật đi hoàn cho tiền giả (PLAN Phase 8, review bảo mật Phase 6).
 */
export function SimulatedChip({ size = 'full', className }: SimulatedChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border-2 border-son bg-danger-bg px-2.5 py-0.5 text-[12.5px] leading-snug font-extrabold whitespace-nowrap text-son-dark',
        className,
      )}
    >
      <Icon name="alert" strokeWidth={2.6} className="size-4" />
      {size === 'full' ? 'Giả lập · không chuyển tiền thật' : 'Giả lập'}
    </span>
  );
}

const STATUS_CHIP: Readonly<Partial<Record<OrderStatus, { label: string; className: string }>>> = {
  paid: { label: 'Đã thanh toán', className: 'bg-nui-bg text-nui-dark' },
  pending_payment: { label: 'Chờ thanh toán', className: 'bg-lua-bg text-lua-ink' },
};

/** Trạng thái đơn ở tab Phát cơm (bổ sung cho mockup, PLAN mục 15.7). */
export function OrderStatusChip({ status }: { status: OrderStatus }) {
  const chip = STATUS_CHIP[status];
  if (!chip) return null;
  return (
    <span
      className={cn(
        'inline-flex rounded-full border-2 border-ink px-2.5 py-0.5 text-[12.5px] leading-snug font-extrabold whitespace-nowrap',
        chip.className,
      )}
    >
      {chip.label}
    </span>
  );
}

interface TabEmptyProps {
  icon: IconName;
  tone: BadgeTone;
  title: string;
  hint?: string;
}

/** Trạng thái trống của một tab (bổ sung cho mockup). */
export function TabEmpty({ icon, tone, title, hint }: TabEmptyProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <IconBadge icon={icon} tone={tone} size="md" />
      <p className="m-0 font-display text-xl leading-tight font-extrabold">{title}</p>
      {hint && <p className="m-0 max-w-[420px] text-sm text-ink-muted">{hint}</p>}
    </div>
  );
}

const SKELETON_ROWS = ['a', 'b', 'c'] as const;

export function TabLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 p-[18px]">
      <span className="sr-only">{label}</span>
      {SKELETON_ROWS.map((key) => (
        <Skeleton key={key} tone="raised" className="h-11 w-full rounded-lg" />
      ))}
    </div>
  );
}
