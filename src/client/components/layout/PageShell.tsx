import type { ReactNode } from 'react';
import { DoPaperBg } from '@client/components/brand/DoPaperBg';
import { NuiFooter } from '@client/components/brand/NuiFooter';
import { AppHeader } from './AppHeader';

interface PageShellProps {
  /** Nội dung trang, thường là một thẻ <main>. */
  children: ReactNode;
}

/** Khung trang chung: nền giấy dó, header, nội dung, chân trang dải núi. */
export function PageShell({ children }: PageShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <DoPaperBg />
      <AppHeader />
      <div className="relative flex flex-1 flex-col">{children}</div>
      <NuiFooter />
    </div>
  );
}
