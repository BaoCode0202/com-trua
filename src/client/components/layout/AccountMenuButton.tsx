import { useState, type ComponentType, type KeyboardEvent } from 'react';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import type { AccountMenuProps, MenuHighlight, OpenRequest } from './AccountMenu';
import { ACCOUNT_TRIGGER_CLASS } from './account-menu-classes';
import { AccountTriggerContent } from './AccountTriggerContent';

// Menu tài khoản dùng Base UI Menu (định vị popup, phím mũi tên...), nặng khoảng 30 kB gzip nếu
// nằm trong bundle trang chủ. Nên header vẽ một nút chờ trông y hệt; di chuột hay focus vào là tải
// trước, bấm (hoặc Enter, Space, mũi tên) thì chờ tải xong rồi đổi sang menu thật và mở luôn. Đã
// tải một lần thì các trang sau vẽ thẳng nút thật.

type AccountMenuComponent = ComponentType<AccountMenuProps>;

const LOAD_ERROR = 'Chưa mở được menu tài khoản, bạn thử lại nhé.';

let loadedMenu: AccountMenuComponent | null = null;
let pendingLoad: Promise<AccountMenuComponent> | null = null;

function loadMenu(): Promise<AccountMenuComponent> {
  if (loadedMenu) return Promise.resolve(loadedMenu);
  pendingLoad ??= import('./AccountMenu').then(
    (module) => {
      loadedMenu = module.AccountMenu;
      return module.AccountMenu;
    },
    (error: unknown) => {
      pendingLoad = null; // lần bấm sau tải lại
      throw error;
    },
  );
  return pendingLoad;
}

function prefetchMenu(): void {
  // Tải trước chỉ là tiện: lỗi thì lần bấm sau tải lại và báo lỗi ở đó.
  loadMenu().catch(() => undefined);
}

// Giống nút thật của Base UI: Enter, Space, mũi tên xuống mở và chọn mục đầu; mũi tên lên chọn
// mục cuối (mẫu menu button của WAI-ARIA).
const KEY_HIGHLIGHT: Partial<Record<string, MenuHighlight>> = {
  Enter: 'first',
  ' ': 'first',
  ArrowDown: 'first',
  ArrowUp: 'last',
};

interface PlaceholderProps {
  name: string;
  isLoading: boolean;
  onActivate: (highlight: MenuHighlight | null) => void;
}

/** Nút chờ: cùng tên, cùng vai trò với nút thật (mở một menu). */
function PlaceholderTrigger({ name, isLoading, onActivate }: PlaceholderProps) {
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={false}
      aria-busy={isLoading || undefined}
      className={cn(ACCOUNT_TRIGGER_CLASS, 'aria-busy:cursor-progress')}
      onPointerEnter={prefetchMenu}
      onFocus={prefetchMenu}
      onClick={() => onActivate(null)}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        const highlight = KEY_HIGHLIGHT[event.key];
        if (!highlight) return;
        event.preventDefault();
        onActivate(highlight);
      }}
    >
      <AccountTriggerContent name={name} />
    </button>
  );
}

interface AccountMenuButtonProps {
  name: string;
}

/** Ô tài khoản ở header: nút chờ cho tới khi menu thật (AccountMenu) tải xong. */
export function AccountMenuButton({ name }: AccountMenuButtonProps) {
  const { session } = useSession();
  // Tải sẵn hồ sơ (role) để menu mở ra đã có hay không có "Trang quản trị", không chen vào sau.
  useProfile(session?.user.id);
  const [menu, setMenu] = useState<{ Component: AccountMenuComponent } | null>(() =>
    loadedMenu ? { Component: loadedMenu } : null,
  );
  const [openRequest, setOpenRequest] = useState<OpenRequest | null>(null);

  function activate(highlight: MenuHighlight | null): void {
    if (openRequest) return; // Space bấm phím rồi nhả còn sinh thêm click: chỉ tính một lần
    setOpenRequest({ highlight });
    loadMenu().then(
      (Component) => setMenu({ Component }),
      (error: unknown) => {
        console.warn('Không tải được menu tài khoản:', error);
        setOpenRequest(null);
        showToast({ kind: 'error', title: LOAD_ERROR });
      },
    );
  }

  if (menu) return <menu.Component name={name} openRequest={openRequest} />;
  return <PlaceholderTrigger name={name} isLoading={openRequest !== null} onActivate={activate} />;
}
