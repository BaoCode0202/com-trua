import { ADMIN_CARD_CLASS, ADMIN_CARD_TITLE_CLASS } from '@client/components/admin/admin-classes';
import { Button } from '@client/components/ui/button';
import { IconBadge } from '@client/components/ui/icon-badge';
import { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import type { CreateMenuResult, PreviousMenuRef } from '@client/lib/admin/menu-data';
import { createMenuToast } from '@client/lib/admin/menu-feedback';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import { formatVnDayLabel } from '@shared/time';

interface NoMenuCardProps {
  menuDate: string;
  previousMenu: PreviousMenuRef | null;
  canEdit: boolean;
  /** Gọi sau khi tạo menu xong (thẻ này biến mất) để chuyển focus về tiêu đề trang. */
  onCreated: () => void;
  className?: string;
}

interface CreateMenuActionsProps {
  menuDate: string;
  /** Menu gần nhất có món để copy; null thì chỉ có "Tạo menu trống". */
  copySource: PreviousMenuRef | null;
  onCreated: () => void;
}

/** Hai nút tạo menu. Tạo không cần xác nhận: menu mới luôn là nháp, chưa ai thấy. */
function CreateMenuActions({ menuDate, copySource, onCreated }: CreateMenuActionsProps) {
  const { createMenu } = useAdminMenuActions(menuDate);
  const pendingSource = createMenu.isPending ? createMenu.variables : undefined;

  async function create(copyFromMenuId: number | null): Promise<void> {
    let result: CreateMenuResult;
    try {
      result = await createMenu.mutateAsync(copyFromMenuId);
    } catch (error) {
      // Chỉ tới đây khi chính bước tạo menu lỗi (bước chép món lỗi nằm trong `result`).
      showErrorToast('Chưa tạo được menu', error);
      return;
    }
    const sourceLabel = copySource ? formatVnDayLabel(copySource.menuDate) : '';
    const toast = createMenuToast(result.copy, sourceLabel);
    if (toast) showToast(toast);
    onCreated();
  }

  return (
    <div className="flex flex-wrap gap-3 pt-1">
      {copySource && (
        <Button
          isBusy={pendingSource === copySource.id}
          busyLabel="Đang copy…"
          disabled={createMenu.isPending}
          onClick={() => void create(copySource.id)}
          // Tên ngày dài: cho xuống dòng ở màn hẹp thay vì tràn khỏi thẻ.
          className="h-auto min-h-[46px] max-w-full rounded-lg border-2 px-5 py-2 whitespace-normal"
        >
          Copy menu {formatVnDayLabel(copySource.menuDate)} ({copySource.itemCount} món)
        </Button>
      )}
      <Button
        variant={copySource ? 'outline' : 'primary'}
        isBusy={pendingSource === null}
        busyLabel="Đang tạo…"
        disabled={createMenu.isPending}
        onClick={() => void create(null)}
        className="h-[46px] rounded-lg border-2 px-5"
      >
        Tạo menu trống
      </Button>
    </div>
  );
}

/**
 * Ngày chưa có menu (mockup chưa vẽ, PLAN mục 15.6): gợi ý copy menu gần nhất hoặc tạo menu trống.
 * Ngày đã qua thì chỉ báo là không có menu.
 */
export function NoMenuCard({
  menuDate,
  previousMenu,
  canEdit,
  onCreated,
  className,
}: NoMenuCardProps) {
  // Menu gần nhất mà không có món nào thì copy cũng chẳng được gì: chỉ gợi ý tạo menu trống.
  const copySource = previousMenu !== null && previousMenu.itemCount > 0 ? previousMenu : null;

  return (
    <section
      aria-labelledby="no-menu-title"
      className={cn(ADMIN_CARD_CLASS, 'flex flex-col items-start gap-3 px-6 py-7', className)}
    >
      <IconBadge icon="bowl" tone="lua-bg" size="md" />
      <h2 id="no-menu-title" className={ADMIN_CARD_TITLE_CLASS}>
        {canEdit ? 'Ngày này chưa có menu' : 'Ngày này không có menu.'}
      </h2>
      {canEdit && (
        <>
          <p className="m-0 max-w-[520px] text-ink-soft">
            {copySource
              ? 'Copy menu gần nhất cho nhanh rồi sửa lại, hoặc tạo menu trống rồi thêm món từ Thư viện món.'
              : 'Tạo menu trống rồi thêm món từ Thư viện món nhé.'}
          </p>
          <CreateMenuActions menuDate={menuDate} copySource={copySource} onCreated={onCreated} />
        </>
      )}
    </section>
  );
}
