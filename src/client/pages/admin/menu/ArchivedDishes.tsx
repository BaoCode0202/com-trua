import { useRef, type RefObject } from 'react';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { useArchivedDishes, useDishActions } from '@client/hooks/admin/useAdminMenu';
import type { AdminDish } from '@client/lib/admin/menu-data';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import { formatVnd } from '@shared/money';
import { useSaveTracker } from './useSaveTracker';

interface ArchivedDishesProps {
  /** Khôi phục món cuối cùng thì cả mục biến mất: focus về tiêu đề "Thư viện món". */
  fallbackFocusRef: RefObject<HTMLElement | null>;
}

interface ArchivedRowProps {
  dish: AdminDish;
  onRestore: (dish: AdminDish) => Promise<void>;
}

function ArchivedRow({ dish, onRestore }: ArchivedRowProps) {
  const { isBusy, track } = useSaveTracker();
  return (
    <li className="flex min-h-[52px] items-center justify-between gap-2 border-t-[1.5px] border-dashed border-line-dash py-1 pr-2 pl-4">
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="font-bold text-ink-soft">{dish.name}</span>
        <span className="pt-0.5 text-[12.5px] text-ink-muted">
          Giá mặc định {formatVnd(dish.defaultPrice)}
        </span>
      </span>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Khôi phục món ${dish.name}`}
        isBusy={isBusy}
        busyLabel="Đang khôi phục…"
        onClick={() => void track(() => onRestore(dish))}
        className="rounded-md border-2 px-3 font-body text-[13.5px] font-extrabold"
      >
        Khôi phục
      </Button>
    </li>
  );
}

/**
 * Mục "Món đã lưu trữ (N)" cuối thư viện, mặc định thu gọn. Tên món là duy nhất nên món đã lưu
 * trữ chặn việc tạo lại cùng tên: khôi phục nó thay vì tạo mới.
 */
export function ArchivedDishes({ fallbackFocusRef }: ArchivedDishesProps) {
  const archivedQuery = useArchivedDishes();
  const { restoreDish } = useDishActions();
  const summaryRef = useRef<HTMLElement>(null);

  if (archivedQuery.isError) {
    return (
      <p className="m-0 flex flex-wrap items-center gap-x-2 border-t-2 border-ink px-4 py-2 text-[13px] text-ink-muted">
        Chưa tải được món đã lưu trữ.
        <Button variant="text" onClick={() => void archivedQuery.refetch()} className="text-sm">
          Thử lại
        </Button>
      </p>
    );
  }
  if (!archivedQuery.isSuccess || archivedQuery.data.length === 0) return null;
  const dishes = archivedQuery.data;

  async function restore(dish: AdminDish): Promise<void> {
    try {
      await restoreDish.mutateAsync(dish.id);
      showToast({ kind: 'success', title: `Đã khôi phục món ${dish.name}` });
      // Dòng vừa khôi phục biến mất: focus về đầu mục, hoặc về tiêu đề thư viện nếu mục đã trống.
      const target = dishes.length > 1 ? summaryRef.current : fallbackFocusRef.current;
      target?.focus();
    } catch (error) {
      showErrorToast(`Chưa khôi phục được ${dish.name}`, error);
    }
  }

  return (
    <details className="group border-t-2 border-ink">
      <summary
        ref={summaryRef}
        className="flex h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-bold text-ink-soft hover:bg-paper-deep [&::-webkit-details-marker]:hidden"
      >
        Món đã lưu trữ ({dishes.length})
        <Icon
          name="chevronRight"
          className="size-4 transition-transform duration-150 group-open:rotate-90"
        />
      </summary>
      <ul className="m-0 list-none p-0">
        {dishes.map((dish) => (
          <ArchivedRow key={dish.id} dish={dish} onRestore={restore} />
        ))}
      </ul>
    </details>
  );
}
