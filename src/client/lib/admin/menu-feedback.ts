import type { ToastKind } from '@client/lib/toast-kinds';
import type { MenuCopyOutcome } from './menu-data';

// Câu báo sau khi tạo menu / copy menu cũ (thuần, để test được).

export interface FeedbackToast {
  kind: ToastKind;
  title: string;
  description?: string;
}

/** Copy xong mà không chép được món nào (các món của menu cũ đã lưu trữ hết). */
export function emptyCopyToast(sourceDayLabel: string): FeedbackToast {
  return {
    kind: 'info',
    title: `Menu ${sourceDayLabel} không còn món nào để copy`,
    description: 'Các món đó đã lưu trữ hết. Bạn thêm món từ Thư viện món nhé.',
  };
}

/**
 * Toast sau khi tạo menu. null = không cần báo gì (giao diện đã đổi sang bảng món).
 * Menu đã tạo mà chép món lỗi thì không được báo "chưa tạo được menu".
 */
export function createMenuToast(
  copy: MenuCopyOutcome,
  sourceDayLabel: string,
): FeedbackToast | null {
  if (copy.status === 'failed') {
    return {
      kind: 'warning',
      title: 'Đã tạo menu nhưng chưa copy được món.',
      description: 'Bạn bấm "Copy menu hôm trước" lần nữa nhé.',
    };
  }
  if (copy.status === 'copied' && copy.count === 0) return emptyCopyToast(sourceDayLabel);
  return null;
}
