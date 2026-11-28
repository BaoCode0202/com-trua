import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { describeError } from '@client/lib/describe-error';
import { cn } from '@client/lib/utils';

interface QueryErrorNoticeProps {
  /** Câu nói cái gì chưa tải được, VD "Chưa tải được menu ngày này". */
  title: string;
  error: unknown;
  onRetry: () => void;
  isRetrying?: boolean;
  className?: string;
}

/** Khung lỗi khi tải dữ liệu thất bại, có nút "Thử lại" (nền lỗi của design system). */
export function QueryErrorNotice({
  title,
  error,
  onRetry,
  isRetrying = false,
  className,
}: QueryErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-2.5 rounded-2xl border-2 border-son bg-danger-bg p-4 text-danger-ink',
        className,
      )}
    >
      <p className="m-0 flex items-center gap-2 font-bold">
        <Icon name="alert" className="size-[18px] text-son" />
        {title}
      </p>
      <p className="m-0 text-sm">{describeError(error)}</p>
      <Button
        variant="outline"
        size="sm"
        isBusy={isRetrying}
        busyLabel="Đang tải lại…"
        onClick={onRetry}
        className="rounded-lg border-2"
      >
        Thử lại
      </Button>
    </div>
  );
}
