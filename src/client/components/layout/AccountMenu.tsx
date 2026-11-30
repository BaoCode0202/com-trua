import { Menu } from '@base-ui/react/menu';
import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { REFUND_ACCOUNT_ANCHOR } from '@client/components/my-orders/my-orders-focus';
import { Icon, type IconName } from '@client/components/ui/icon';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { useSignOut } from '@client/hooks/useSignOut';
import { ADMIN_MENU_PATH } from '@client/lib/admin/admin-paths';
import { MY_ORDERS_PATH } from '@client/lib/orders/order-paths';
import { PRIVACY_PATH } from '@client/lib/privacy';
import { cn } from '@client/lib/utils';
import { ACCOUNT_TRIGGER_CLASS } from './account-menu-classes';
import { AccountTriggerContent } from './AccountTriggerContent';

export type MenuHighlight = 'first' | 'last';

/** Người dùng đã bấm nút chờ lúc menu chưa tải: mở ngay, mở bằng phím thì chọn sẵn mục đầu/cuối. */
export interface OpenRequest {
  highlight: MenuHighlight | null;
}

export interface AccountMenuProps {
  name: string;
  openRequest?: OpenRequest | null;
}

const REFUND_ACCOUNT_PATH = `${MY_ORDERS_PATH}#${REFUND_ACCOUNT_ANCHOR}`;

// Dòng của menu: cao 44px, nền giấy sẫm khi được chọn bằng chuột hay phím mũi tên.
const ITEM_CLASS =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-[15px] font-bold text-ink no-underline outline-offset-[-2px] select-none data-highlighted:bg-paper-deep';

interface MenuLinkProps {
  to: string;
  icon: IconName;
  children: ReactNode;
}

function MenuLink({ to, icon, children }: MenuLinkProps) {
  return (
    <Menu.LinkItem closeOnClick render={<Link to={to} />} className={ITEM_CLASS}>
      <Icon name={icon} strokeWidth={2.2} className="size-5 text-ink-soft" />
      {children}
    </Menu.LinkItem>
  );
}

/**
 * Menu tài khoản ở header (Baro duyệt 2026-11-30, tải riêng qua AccountMenuButton): tên và email, Đơn của tôi, Tài khoản nhận hoàn
 * tiền, Trang quản trị (chỉ admin), Quyền riêng tư, Đăng xuất. Base UI Menu lo phím mũi tên, Esc
 * (đóng và trả focus về ô tài khoản) và bẫy focus khi đang mở.
 */
export function AccountMenu({ name, openRequest = null }: AccountMenuProps) {
  const { session } = useSession();
  const profile = useProfile(session?.user.id);
  const signOut = useSignOut();
  const isAdmin = profile.data?.role === 'admin';
  const email = session?.user.email ?? '';
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingHighlight = useRef(openRequest?.highlight ?? null);

  // Nút thật của Base UI tự chọn mục đầu/cuối khi mở bằng phím; lần mở từ nút chờ thì làm tay.
  function handleOpenChangeComplete(isOpen: boolean): void {
    const highlight = pendingHighlight.current;
    pendingHighlight.current = null;
    if (!isOpen || !highlight) return;
    const items = Array.from(
      popupRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    (highlight === 'last' ? items.at(-1) : items[0])?.focus();
  }

  return (
    <Menu.Root defaultOpen={openRequest !== null} onOpenChangeComplete={handleOpenChangeComplete}>
      <Menu.Trigger className={ACCOUNT_TRIGGER_CLASS}>
        <AccountTriggerContent name={name} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="z-50"
        >
          <Menu.Popup
            ref={popupRef}
            className="flex w-[min(300px,calc(100vw-2rem))] origin-(--transform-origin) flex-col gap-0.5 rounded-3xl border-[2.5px] border-ink bg-paper-raised p-2 text-ink shadow-xl transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
          >
            {/* Dòng đầu chỉ để đọc (không nhận focus): tên và email đang đăng nhập. */}
            <div className="mx-1 mb-1 flex flex-col border-b-2 border-dashed border-line-dash px-2 pt-1.5 pb-2.5 leading-snug">
              <span className="truncate font-display text-lg font-extrabold">{name}</span>
              {email && <span className="text-[13.5px] break-all text-ink-muted">{email}</span>}
            </div>
            <MenuLink to={MY_ORDERS_PATH} icon="receipt">
              Đơn của tôi
            </MenuLink>
            <MenuLink to={REFUND_ACCOUNT_PATH} icon="bank">
              Tài khoản nhận hoàn tiền
            </MenuLink>
            {isAdmin && (
              <MenuLink to={ADMIN_MENU_PATH} icon="gear">
                Trang quản trị
              </MenuLink>
            )}
            <MenuLink to={PRIVACY_PATH} icon="shield">
              Quyền riêng tư
            </MenuLink>
            <Menu.Separator className="mx-1 my-1 border-t-2 border-dashed border-line-dash" />
            <Menu.Item className={cn(ITEM_CLASS, 'text-son-dark')} onClick={() => void signOut()}>
              <Icon name="signOut" strokeWidth={2.2} className="size-5" />
              Đăng xuất
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
