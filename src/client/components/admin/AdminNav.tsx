import { Link, NavLink } from 'react-router';
import { Icon, type IconName } from '@client/components/ui/icon';
import { useBacklogCount } from '@client/hooks/admin/useAdminOrders';
import {
  ADMIN_MENU_PATH,
  ADMIN_ORDERS_PATH,
  ADMIN_SETTINGS_PATH,
} from '@client/lib/admin/admin-paths';
import { HOME_PATH } from '@client/lib/login-intent';
import { cn } from '@client/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  /** Hiện số việc còn tồn (cần hoàn + giao dịch chưa khớp) cạnh mục này. */
  hasBacklog?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: ADMIN_MENU_PATH, label: 'Mâm hôm nay', icon: 'tray' },
  { to: ADMIN_ORDERS_PATH, label: 'Đơn hàng', icon: 'receipt', hasBacklog: true },
  { to: ADMIN_SETTINGS_PATH, label: 'Cài đặt', icon: 'gear' },
];

/** Huy hiệu son cạnh "Đơn hàng"; chưa biết số hoặc không còn việc thì không hiện. */
function BacklogBadge() {
  const count = useBacklogCount().data;
  if (!count) return null;
  return (
    <span className="ml-auto rounded-full bg-son px-2 text-xs leading-5 font-extrabold text-paper-raised">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">, {count} việc còn tồn</span>
    </span>
  );
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'flex h-11 items-center gap-2.5 rounded-lg px-3 font-bold whitespace-nowrap no-underline transition-transform duration-100 active:scale-[0.97]',
    isActive ? 'bg-ink text-paper-raised' : 'text-ink hover:bg-paper-deep',
  );
}

/** Huy hiệu "Cơm Trưa / Quản trị" đầu thanh bên (AdminMenu). */
function AdminBrand() {
  return (
    <span className="flex items-center gap-2.5 lg:px-1.5 lg:pb-4">
      <span className="flex size-9 flex-none items-center justify-center rounded-full border-2 border-ink bg-son text-paper-raised">
        <Icon name="bowl" strokeWidth={2} />
      </span>
      <span className="flex flex-col leading-[1.15]">
        <span className="font-display text-lg font-extrabold">Cơm Trưa</span>
        <span className="text-xs font-bold tracking-[0.12em] text-ink-muted uppercase">
          Quản trị
        </span>
      </span>
    </span>
  );
}

/**
 * Điều hướng admin. Từ 1024px là thanh bên rộng 232px như mockup; hẹp hơn thì thành thanh ngang
 * ở trên: hàng đầu là huy hiệu và "Về trang đặt cơm", hàng dưới là các trang.
 */
export function AdminNav() {
  return (
    <nav
      aria-label="Quản trị"
      className="flex flex-none flex-col gap-2 border-b-2 border-ink bg-paper-raised px-4 py-3 lg:sticky lg:top-0 lg:h-dvh lg:w-[232px] lg:gap-1.5 lg:border-r-2 lg:border-b-0 lg:px-3.5 lg:py-5"
    >
      {/* Ở desktop khung này "biến mất" để "Về trang đặt cơm" xuống đáy thanh bên. */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 lg:contents">
        <AdminBrand />
        <Link
          to={HOME_PATH}
          className="flex h-11 items-center gap-2 px-2 text-sm font-semibold text-ink-muted no-underline hover:text-ink lg:order-last lg:mt-auto lg:px-3"
        >
          <Icon name="arrowLeft" strokeWidth={2.2} className="size-4" />
          Về trang đặt cơm
        </Link>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0 lg:flex-col lg:flex-nowrap">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} className={navLinkClass}>
              <Icon name={item.icon} strokeWidth={2} className="size-[18px]" />
              {item.label}
              {item.hasBacklog && <BacklogBadge />}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
