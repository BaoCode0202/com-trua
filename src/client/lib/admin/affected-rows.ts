import { ApiError } from '@client/lib/api';

/**
 * Lệnh sửa/xoá chạy với `.select('id')` trả lại các dòng đã đụng tới. Không dòng nào (bản ghi đã
 * bị xoá, hoặc RLS chặn) thì ném NOT_FOUND để giao diện không báo "Đã lưu" cho một lệnh không làm gì.
 */
export function requireAffectedRows(rows: readonly unknown[] | null): void {
  if (!rows || rows.length === 0) throw new ApiError('NOT_FOUND');
}
