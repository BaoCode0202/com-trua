import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { TabLoading } from './OrdersParts';

interface QueryPanelProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}

/** Lần tải lại ngầm bị lỗi: vẫn hiện dữ liệu cũ, kèm băng nhỏ và nút thử lại. */
function StaleBanner({ isRetrying, onRetry }: { isRetrying: boolean; onRetry: () => void }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-dashed border-son bg-danger-bg px-4 py-1.5 text-[13.5px] font-semibold text-danger-ink sm:px-[18px]"
    >
      <Icon name="wifiOff" className="size-4 flex-none text-son" />
      Mất kết nối, đang hiện dữ liệu cũ.
      <Button
        variant="text"
        isBusy={isRetrying}
        busyLabel="Đang tải lại…"
        className="min-h-9 text-[13.5px]"
        onClick={onRetry}
      >
        Thử lại
      </Button>
    </div>
  );
}

/**
 * Nội dung một tab theo trạng thái query (M1): có dữ liệu thì luôn vẽ dữ liệu (kể cả khi lần tải
 * lại ngầm lỗi, để hộp thoại và form đang mở không bị gỡ); chỉ khi chưa có gì mới hiện khung lỗi
 * hoặc khung đang tải.
 */
export function QueryPanel<T>({ query, children }: QueryPanelProps<T>) {
  if (query.data !== undefined) {
    return (
      <>
        {query.isError && (
          <StaleBanner isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
        )}
        {children(query.data)}
      </>
    );
  }
  if (query.isError) {
    return (
      <QueryErrorNotice
        title="Chưa tải được dữ liệu tab này"
        error={query.error}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
        className="m-4"
      />
    );
  }
  return <TabLoading label="Đang tải…" />;
}
