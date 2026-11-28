import { useId, type RefObject } from 'react';
import { Button } from '@client/components/ui/button';
import type { AdminMenu, AdminMenuItem } from '@client/lib/admin/menu-data';
import { publishBlockReason } from '@client/lib/admin/menu-rules';

interface DraftMenuActionsProps {
  menu: AdminMenu;
  items: readonly AdminMenuItem[];
  now: Date;
  /** Còn lệnh lưu món đang chạy: khoá cả hai nút cho tới khi xong. */
  isSaving: boolean;
  deleteButtonRef: RefObject<HTMLButtonElement | null>;
  publishButtonRef: RefObject<HTMLButtonElement | null>;
  onDelete: () => void;
  onPublish: () => void;
}

/**
 * Nút của menu nháp: "Xoá menu nháp" và "Publish & báo Discord" (cả hai mở hộp xác nhận).
 * Không publish được (quá giờ chốt, chưa có món nào đang bán) thì khoá nút, ghi lý do ngay cạnh,
 * và hộp xác nhận không mở.
 */
export function DraftMenuActions({
  menu,
  items,
  now,
  isSaving,
  deleteButtonRef,
  publishButtonRef,
  onDelete,
  onPublish,
}: DraftMenuActionsProps) {
  const reasonId = useId();
  const blockReason = publishBlockReason(menu.closesAt, items, now);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 lg:justify-end">
      {blockReason && (
        <p
          id={reasonId}
          className="m-0 basis-full text-[13px] leading-snug text-ink-muted lg:max-w-[300px] lg:basis-auto"
        >
          {blockReason}
        </p>
      )}
      <Button
        ref={deleteButtonRef}
        variant="outline"
        disabled={isSaving}
        onClick={onDelete}
        className="h-[46px] rounded-lg border-2 font-body font-bold"
      >
        Xoá menu nháp
      </Button>
      <Button
        ref={publishButtonRef}
        disabled={blockReason !== null || isSaving}
        aria-describedby={blockReason ? reasonId : undefined}
        onClick={onPublish}
        className="h-[46px] rounded-lg border-2 px-5"
      >
        Publish &amp; báo Discord
      </Button>
    </div>
  );
}
