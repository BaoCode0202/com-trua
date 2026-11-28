import { Link, NavLink } from 'react-router';
import { BrandMark, BrandWordmark } from '@client/components/brand/BrandLogo';
import { Button } from '@client/components/ui/button';
import { useOpenLoginDialog } from '@client/hooks/useOpenLoginDialog';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { HOME_PATH } from '@client/lib/login-intent';
import { getInitials } from '@client/lib/person-name';
import { cn } from '@client/lib/utils';

interface AccountBadgeProps {
  name: string;
}

/** Ô tài khoản: mobile chỉ là vòng tròn chữ viết tắt, từ `sm` thêm tên bên cạnh (NinhBinh). */
function AccountBadge({ name }: AccountBadgeProps) {
  return (
    <span className="flex size-11 flex-none items-center justify-center rounded-full border-2 border-ink bg-nui shadow-sm sm:h-[46px] sm:w-auto sm:gap-2.5 sm:bg-paper-raised sm:pr-4 sm:pl-1">
      <span
        aria-hidden="true"
        className="flex items-center justify-center text-[13px] font-extrabold text-paper-raised sm:size-9 sm:rounded-full sm:bg-nui"
      >
        {getInitials(name)}
      </span>
      <span className="sr-only max-w-[180px] truncate text-[15px] font-bold text-ink sm:not-sr-only">
        {name}
      </span>
    </span>
  );
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'hidden h-11 items-center rounded-full px-[18px] text-[15px] font-bold no-underline sm:flex',
    isActive ? 'bg-ink text-paper-raised' : 'text-ink hover:bg-paper-deep',
  );
}

/**
 * Header chung (NinhBinh, DangNhap). Chưa đăng nhập: nút "Đăng nhập" viền mực mở hộp đăng nhập
 * ngay trên trang đang xem. Đã đăng nhập: ô tài khoản.
 */
export function AppHeader() {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);
  const openLoginDialog = useOpenLoginDialog();

  const accountName = profile.data?.full_name ?? session?.user.email ?? '';

  return (
    <header className="relative border-b-[3px] border-ink bg-paper-raised">
      <div className="mx-auto flex min-h-[66px] max-w-[1240px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 sm:py-3.5">
        <Link
          to={HOME_PATH}
          className="flex min-h-11 items-center gap-2.5 text-ink no-underline sm:gap-3.5"
        >
          {/* Màn rất hẹp (dưới 375px) không đủ chỗ cho cả huy hiệu lẫn nút đăng nhập. */}
          <BrandMark className="max-[375px]:hidden" />
          <span className="flex flex-col leading-[1.05]">
            <BrandWordmark />
            <span className="hidden text-xs font-bold tracking-[0.14em] text-ink-muted uppercase lg:block">
              Ticketbox · ăn trưa như ở nhà
            </span>
          </span>
        </Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-2.5">
          <NavLink to={HOME_PATH} end className={navLinkClass}>
            Mâm hôm nay
          </NavLink>
          {status === 'signed-in' && <AccountBadge name={accountName} />}
          {status === 'signed-out' && (
            <Button variant="outline" size="pill" onClick={openLoginDialog}>
              Đăng nhập
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
