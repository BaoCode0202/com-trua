import type { ReactNode } from 'react';
import { ADMIN_CARD_TITLE_CLASS } from '@client/components/admin/admin-classes';

interface SettingsCardProps {
  id: string;
  title: string;
  children: ReactNode;
}

/** Một thẻ của trang Cài đặt (AdminCaiDat): giấy nổi, viền mực, bóng khối 4px. */
export function SettingsCard({ id, title, children }: SettingsCardProps) {
  const titleId = `${id}-title`;
  return (
    <section
      aria-labelledby={titleId}
      className="relative flex min-w-0 flex-col gap-3.5 rounded-3xl border-2 border-ink bg-paper-raised px-5 py-[18px] shadow-lg"
    >
      <h2 id={titleId} className={ADMIN_CARD_TITLE_CLASS}>
        {title}
      </h2>
      {children}
    </section>
  );
}
