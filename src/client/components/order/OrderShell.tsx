import type { ReactNode } from 'react';
import { DoPaperBg } from '@client/components/brand/DoPaperBg';
import { NuiFooter } from '@client/components/brand/NuiFooter';
import { AppHeader } from '@client/components/layout/AppHeader';

interface OrderShellProps {
  /** Header gọn riêng cho mobile (ThanhToanMobile); có thì header chung chỉ hiện từ 640px. */
  mobileHeader?: ReactNode;
  children: ReactNode;
}

/** Khung trang đơn hàng: như PageShell, nhưng mobile có thể thay header chung bằng header riêng. */
export function OrderShell({ mobileHeader, children }: OrderShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <DoPaperBg />
      <div className={mobileHeader ? 'hidden sm:block' : undefined}>
        <AppHeader />
      </div>
      {mobileHeader && <div className="relative sm:hidden">{mobileHeader}</div>}
      <div className="relative flex flex-1 flex-col">{children}</div>
      <NuiFooter />
    </div>
  );
}
