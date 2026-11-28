import { useState } from 'react';
import type { useAdminMenuActions } from '@client/hooks/admin/useAdminMenu';
import type { MenuItemPatch } from '@client/lib/admin/admin-repository';
import { parseFieldInput } from '@client/lib/admin/form-input';
import type { AdminMenuItem } from '@client/lib/admin/menu-data';
import { showErrorToast } from '@client/lib/admin/notify';
import { menuItemPriceSchema, menuItemQuotaSchema } from '@shared/admin-schemas';
import { formatThousands } from '@shared/money';
import { useInlineField, type InlineField } from './useInlineField';
import { useSaveTracker } from './useSaveTracker';

type MenuActions = ReturnType<typeof useAdminMenuActions>;

export interface MenuItemRowOptions {
  item: AdminMenuItem;
  updateItem: MenuActions['updateItem'];
  removeItem: MenuActions['removeItem'];
  /** Gọi sau khi bỏ món xong (dòng biến mất) để chuyển focus đi chỗ khác. */
  onRemoved: () => void;
}

export interface MenuItemRowState {
  /** Có việc lưu nào của dòng này đang chạy. */
  isBusy: boolean;
  price: InlineField;
  quota: InlineField;
  isAvailable: boolean;
  toggleAvailable: (next: boolean) => Promise<void>;
  isRemoving: boolean;
  remove: () => Promise<void>;
}

/** Việc lưu của một dòng "Món trong menu": giá, số suất, bật/tắt, bỏ khỏi menu. Lỗi thì hiện toast. */
export function useMenuItemRow({
  item,
  updateItem,
  removeItem,
  onRemoved,
}: MenuItemRowOptions): MenuItemRowState {
  const { isBusy, track } = useSaveTracker();
  // Công tắc đổi ngay khi bấm, không chờ tải lại; lưu xong thì lấy lại giá trị từ database.
  const [pendingAvailable, setPendingAvailable] = useState<boolean | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const run = (work: () => Promise<unknown>, failTitle: string): Promise<boolean> =>
    track(async () => {
      try {
        await work();
        return true;
      } catch (error) {
        showErrorToast(failTitle, error);
        return false;
      }
    });
  const savePatch = (patch: MenuItemPatch, failTitle: string): Promise<boolean> =>
    run(() => updateItem.mutateAsync({ itemId: item.id, patch }), failTitle);

  const price = useInlineField({
    serverText: formatThousands(item.price),
    parse: (text) => parseFieldInput(menuItemPriceSchema, text),
    isUnchanged: (value) => value === item.price,
    save: (value) => savePatch({ price: value }, `Chưa lưu được giá ${item.name}`),
  });
  const quota = useInlineField({
    serverText: item.quota === null ? '' : String(item.quota),
    parse: (text) => parseFieldInput(menuItemQuotaSchema, text),
    isUnchanged: (value) => value === item.quota,
    save: (value) => savePatch({ quota: value }, `Chưa lưu được số suất ${item.name}`),
  });

  async function toggleAvailable(next: boolean): Promise<void> {
    setPendingAvailable(next);
    await savePatch({ isAvailable: next }, `Chưa ${next ? 'bật' : 'tắt'} được ${item.name}`);
    setPendingAvailable((current) => (current === next ? null : current));
  }

  async function remove(): Promise<void> {
    setIsRemoving(true);
    const isRemoved = await run(
      () => removeItem.mutateAsync(item.id),
      `Chưa bỏ được ${item.name} khỏi menu`,
    );
    setIsRemoving(false);
    if (isRemoved) onRemoved();
  }

  return {
    isBusy,
    price,
    quota,
    isAvailable: pendingAvailable ?? item.isAvailable,
    toggleAvailable,
    isRemoving,
    remove,
  };
}
