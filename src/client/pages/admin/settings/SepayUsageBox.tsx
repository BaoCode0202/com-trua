import { Button } from '@client/components/ui/button';
import { Skeleton } from '@client/components/ui/skeleton';
import {
  SEPAY_FREE_MONTHLY_QUOTA,
  useMonthlyIncomingCount,
} from '@client/hooks/admin/useAdminSettings';
import { sepayUsage, type SepayUsageTone } from '@client/lib/admin/sepay-usage';
import { cn } from '@client/lib/utils';

const BAR_TONE_CLASS: Readonly<Record<SepayUsageTone, string>> = {
  ok: 'bg-nui',
  near: 'bg-lua',
  over: 'bg-son',
};

const BOX_CLASS =
  'flex flex-col gap-1.5 rounded-xl border-2 border-dashed border-line-dash px-3.5 py-3';
const TITLE = 'Giao dịch tiền vào tháng này';

interface UsageBodyProps {
  count: number;
}

function UsageBody({ count }: UsageBodyProps) {
  const usage = sepayUsage(count, SEPAY_FREE_MONTHLY_QUOTA);
  return (
    <>
      <span className="flex justify-between gap-2.5 text-sm">
        <span className="font-bold">{TITLE}</span>
        <span
          className={cn('font-extrabold tabular-nums', usage.tone === 'over' && 'text-son-dark')}
        >
          {count} / {SEPAY_FREE_MONTHLY_QUOTA}
        </span>
      </span>
      <div
        role="progressbar"
        aria-label="Giao dịch đã dùng so với gói SePay"
        aria-valuemin={0}
        aria-valuemax={SEPAY_FREE_MONTHLY_QUOTA}
        aria-valuenow={usage.valueNow}
        aria-valuetext={usage.valueText}
        className="h-2.5 overflow-hidden rounded-full border-2 border-ink bg-skeleton"
      >
        <div
          className={cn('h-full', BAR_TONE_CLASS[usage.tone])}
          style={{ width: `${usage.percent}%` }}
        />
      </div>
      <span className="text-[13px] text-ink-soft">{usage.note}</span>
    </>
  );
}

/** Khối "Giao dịch tiền vào tháng này N / 50" (AdminCaiDat, PLAN mục 15.8). */
export function SepayUsageBox() {
  const countQuery = useMonthlyIncomingCount();

  if (countQuery.isSuccess) {
    return (
      <div className={BOX_CLASS}>
        <UsageBody count={countQuery.data} />
      </div>
    );
  }
  if (countQuery.isError) {
    return (
      <div className={BOX_CLASS} role="alert">
        <span className="text-sm font-bold">{TITLE}</span>
        <span className="text-[13px] text-ink-soft">Chưa đếm được giao dịch tháng này.</span>
        <Button
          variant="text"
          isBusy={countQuery.isRefetching}
          busyLabel="Đang đếm lại…"
          onClick={() => void countQuery.refetch()}
          className="self-start text-sm"
        >
          Thử lại
        </Button>
      </div>
    );
  }
  return (
    <div className={BOX_CLASS} role="status" aria-busy="true">
      <span className="flex justify-between gap-2.5 text-sm">
        <span className="font-bold">{TITLE}</span>
        <Skeleton className="h-5 w-14" />
      </span>
      <Skeleton className="h-2.5 rounded-full" />
      <span className="sr-only">Đang đếm giao dịch…</span>
    </div>
  );
}
