// Năm loại toast của PLAN mục 15.9. Tách khỏi React để test được.

export const TOAST_KINDS = ['success', 'info', 'warning', 'neutral', 'error'] as const;

export type ToastKind = (typeof TOAST_KINDS)[number];

const SHORT_MS = 4000;
const LONG_MS = 6000;

// Lỗi không tự ẩn: người dùng phải đọc được rồi tự đóng (hoặc bấm "Thử lại").
const DURATION_MS: Readonly<Record<ToastKind, number>> = {
  success: SHORT_MS,
  info: SHORT_MS,
  warning: LONG_MS,
  neutral: SHORT_MS,
  error: Number.POSITIVE_INFINITY,
};

/** Số toast hiện cùng lúc. */
export const MAX_VISIBLE_TOASTS = 3;

/** Thời gian toast tự ẩn, tính bằng mili giây; `Infinity` nghĩa là giữ tới khi người dùng đóng. */
export function toastDurationMs(kind: ToastKind): number {
  return DURATION_MS[kind];
}

/** Toast lỗi chen ngang trình đọc màn hình (`alert`); các loại khác chờ tới lượt (`status`). */
export function toastRole(kind: ToastKind): 'alert' | 'status' {
  return kind === 'error' ? 'alert' : 'status';
}
