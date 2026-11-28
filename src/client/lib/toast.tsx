import { toast } from 'sonner';
import type { IconName } from '@client/components/ui/icon';
import { ToastCard } from '@client/components/toast/ToastCard';
import { toastDurationMs, type ToastKind } from './toast-kinds';

type ToastId = string | number;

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
  return toast.custom(
    (toastId) => (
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
    { id, duration: toastDurationMs(kind) },
  );
}

/** Đóng một toast; không truyền id thì đóng tất cả. */
export function dismissToast(id?: ToastId): void {
  toast.dismiss(id);
}
