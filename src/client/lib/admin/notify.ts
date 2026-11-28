import { describeError } from '@client/lib/describe-error';
import { showToast } from '@client/lib/toast';

/**
 * Toast lỗi của các thao tác admin: `title` nói việc gì chưa xong, dòng dưới là câu giải thích
 * từ describeError. Toast lỗi giữ tới khi người dùng đóng (PLAN mục 15.9).
 */
export function showErrorToast(title: string, error: unknown): void {
  showToast({ kind: 'error', title, description: describeError(error) });
}
