import { ADMIN_MAIN_CLASS } from '@client/components/admin/admin-classes';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import { Skeleton } from '@client/components/ui/skeleton';
import { useAdminSettings } from '@client/hooks/admin/useAdminSettings';
import { SettingsForm } from './SettingsForm';
import { SettingsHeader } from './SettingsHeader';
import { SETTINGS_FORM_GRID_CLASS } from './settings-layout';

const SKELETON_CARDS = [
  { key: 'ordering', fields: 4 },
  { key: 'delivery', fields: 2 },
  { key: 'bank', fields: 3 },
  { key: 'fee', fields: 2 },
] as const;

/** Bốn thẻ cài đặt đang tải (PLAN mục 15.10). */
function SettingsSkeleton() {
  return (
    <div role="status" aria-busy="true" className={SETTINGS_FORM_GRID_CLASS}>
      <span className="sr-only">Đang tải cài đặt…</span>
      {SKELETON_CARDS.map((card) => (
        <div
          key={card.key}
          className="flex flex-col gap-3.5 rounded-3xl border-2 border-ink bg-paper-raised px-5 py-[18px] shadow-lg"
        >
          <Skeleton className="h-6 w-40" />
          {Array.from({ length: card.fields }, (_, index) => (
            <span key={index} className="flex flex-col gap-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Trang /admin/settings (PLAN mục 15.8, mockup AdminCaiDat). */
export function AdminSettingsPage() {
  const settingsQuery = useAdminSettings();

  if (settingsQuery.isSuccess) return <SettingsForm row={settingsQuery.data} />;

  return (
    <>
      <SettingsHeader isDirty={false} isSaving={false} />
      <main className={ADMIN_MAIN_CLASS}>
        {settingsQuery.isError ? (
          <QueryErrorNotice
            title="Chưa tải được cài đặt"
            error={settingsQuery.error}
            onRetry={() => void settingsQuery.refetch()}
            isRetrying={settingsQuery.isRefetching}
            className="max-w-[560px]"
          />
        ) : (
          <SettingsSkeleton />
        )}
      </main>
    </>
  );
}
