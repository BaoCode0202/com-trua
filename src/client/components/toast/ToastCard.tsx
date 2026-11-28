import { Icon, type IconName } from '@client/components/ui/icon';
import { IconBadge, type BadgeTone } from '@client/components/ui/icon-badge';
import { toastRole, type ToastKind } from '@client/lib/toast-kinds';
import { cn } from '@client/lib/utils';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastCardProps {
  kind: ToastKind;
  title: string;
  description?: string;
  /** Icon riêng cho toast này; bỏ trống thì lấy icon mặc định của loại. */
  icon?: IconName;
  action?: ToastAction;
  onClose: () => void;
}

interface KindStyle {
  shadow: string;
  badge: BadgeTone;
  icon: IconName;
}

// Màu bóng theo loại (ThongBao). "Chú ý" dùng vàng lúa sẫm để bóng không chìm vào nền giấy.
const KIND_STYLE: Readonly<Record<ToastKind, KindStyle>> = {
  success: { shadow: 'shadow-nui', badge: 'nui', icon: 'checkCircle' },
  info: { shadow: 'shadow-men-lam', badge: 'men-lam', icon: 'plus' },
  warning: { shadow: 'shadow-lua-dark', badge: 'lua', icon: 'alert' },
  neutral: { shadow: 'shadow-ink', badge: 'ink', icon: 'lock' },
  error: { shadow: 'shadow-son', badge: 'son', icon: 'xCircle' },
};

/** Thẻ toast theo mockup ThongBao. Thuần hiển thị: việc xếp chồng và tự ẩn do Sonner lo. */
export function ToastCard({ kind, title, description, icon, action, onClose }: ToastCardProps) {
  const style = KIND_STYLE[kind];

  return (
    <div
      role={toastRole(kind)}
      className={cn(
        'flex w-full items-start gap-3 rounded-2xl border-[2.5px] border-ink bg-paper-raised py-3.5 pr-2 pl-3.5 text-ink shadow-lg',
        style.shadow,
      )}
    >
      <IconBadge icon={icon ?? style.icon} tone={style.badge} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-display text-lg leading-[1.2] font-extrabold">{title}</span>
        {description && <span className="text-sm text-ink-soft">{description}</span>}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="relative mt-2 h-9 cursor-pointer self-start rounded-md border-2 border-ink bg-paper px-3.5 text-[13.5px] font-extrabold text-ink transition-transform duration-100 after:absolute after:-inset-x-0.5 after:-inset-y-1.5 hover:bg-paper-deep active:translate-y-px"
          >
            {action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Đóng thông báo"
        onClick={onClose}
        className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full text-ink-muted transition-transform duration-100 hover:bg-paper-deep active:scale-90"
      >
        <Icon name="close" className="size-[18px]" />
      </button>
    </div>
  );
}
