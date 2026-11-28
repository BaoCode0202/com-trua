import type { Context } from 'hono';

/**
 * Chạy một việc sau khi đã trả response (VD gửi Discord), qua `waitUntil` của Workers.
 * Việc truyền vào phải tự bắt lỗi của nó. Không có ExecutionContext (VD trong test không truyền
 * ctx) thì vẫn chạy, chỉ là không ai chờ.
 */
export function runInBackground(c: Context, task: Promise<unknown>): void {
  try {
    c.executionCtx.waitUntil(task);
  } catch {
    void task;
  }
}
