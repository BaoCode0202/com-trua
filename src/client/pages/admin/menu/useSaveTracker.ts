import { useCallback, useState } from 'react';

interface SaveTracker {
  /** Còn ít nhất một việc lưu đang chạy. */
  isBusy: boolean;
  /** Chạy `work` và đếm nó là đang lưu cho tới khi xong (thành công hay lỗi). */
  track: <T>(work: () => Promise<T>) => Promise<T>;
}

/**
 * Đếm các việc lưu đang chạy của một dòng (giá, số suất, bật/tắt có thể lưu cùng lúc). Mutation
 * của TanStack dùng chung cho cả bảng nên `isPending` của nó không cho biết dòng nào đang lưu.
 */
export function useSaveTracker(): SaveTracker {
  const [pendingCount, setPendingCount] = useState(0);

  const track = useCallback(async <T>(work: () => Promise<T>): Promise<T> => {
    setPendingCount((count) => count + 1);
    try {
      return await work();
    } finally {
      setPendingCount((count) => count - 1);
    }
  }, []);

  return { isBusy: pendingCount > 0, track };
}
