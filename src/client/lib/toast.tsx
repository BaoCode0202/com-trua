import type { IconName } from '@client/components/ui/icon';
import { ToastCard } from '@client/components/toast/ToastCard';
import { toastDurationMs, type ToastKind } from './toast-kinds';
import { toasterReady } from './toaster-ready';

// sonner tải riêng (Phase 10, giảm bundle trang chủ): lệnh hiện/đóng toast xếp hàng, chạy đúng
// thứ tự khi sonner đã tải và Toaster đã gắn vào trang.

type ToastId = string | number;
type Sonner = typeof import('sonner');

let sonner: Promise<Sonner> | null = null;
let nextToastId = 0;

/** Toaster không gắn được (tải lỗi) thì thôi chờ: bỏ các toast đang xếp hàng, lần sau thử lại. */
const TOASTER_READY_TIMEOUT_MS = 15_000;

function toasterReadyOrTimeout(): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Toaster chưa gắn vào trang')),
      TOASTER_READY_TIMEOUT_MS,
    );
    void toasterReady.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function loadSonner(): Promise<Sonner> {
  sonner ??= Promise.all([import('sonner'), toasterReadyOrTimeout()])
    .then(([module]) => module)
    .catch((error: unknown) => {
      sonner = null; // lần sau thử tải lại
      throw error;
    });
  return sonner;
}

function withSonner(run: (module: Sonner) => void): void {
  loadSonner()
    .then(run)
    .catch((error: unknown) => {
      console.warn('Không hiện được thông báo:', error instanceof Error ? error.name : error);
    });
}

export interface ToastOptions {
  kind: ToastKind;
  title: string;
  description?: string;
  icon?: IconName;
  /** Nút hành động trong toast ("Hoàn tác", "Thử lại"). Bấm xong toast tự đóng. */
  action?: { label: string; onClick: () => void };
  /** Cùng `id` thì toast mới thay toast cũ (VD "Mất kết nối mạng" không hiện chồng nhiều lần). */
  id?: ToastId;
}

/** Hiện một toast theo design (PLAN mục 15.9). Trả về id để đóng bằng `dismissToast`. */
export function showToast({ kind, title, description, icon, action, id }: ToastOptions): ToastId {
  const toastId = id ?? `toast-${(nextToastId += 1)}`;
  withSonner(({ toast }) => {
    toast.custom(
      () => (
        <ToastCard
          kind={kind}
          title={title}
          description={description}
          icon={icon}
          action={
            action && {
              label: action.label,
              onClick: () => {
                action.onClick();
                toast.dismiss(toastId);
              },
            }
          }
          onClose={() => toast.dismiss(toastId)}
        />
      ),
      { id: toastId, duration: toastDurationMs(kind) },
    );
  });
  return toastId;
}

/** Đóng một toast; không truyền id thì đóng tất cả. */
export function dismissToast(id?: ToastId): void {
  withSonner(({ toast }) => toast.dismiss(id));
}
