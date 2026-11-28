import { IconButton } from '@client/components/admin/IconButton';
import { Button } from '@client/components/ui/button';
import { Chip } from '@client/components/ui/chip';
import type { AdminDish } from '@client/lib/admin/menu-data';
import { formatVnd } from '@shared/money';
import { useSaveTracker } from './useSaveTracker';

/** Trạng thái của món so với menu đang xem. */
export type DishMenuState = 'in-menu' | 'addable' | 'hidden';

interface DishLibraryRowProps {
  dish: AdminDish;
  menuState: DishMenuState;
  onAdd: (dish: AdminDish) => Promise<void>;
  onEdit: (dish: AdminDish) => void;
  onArchive: (dish: AdminDish, opener: HTMLElement) => void;
}

// Danh sách hẹp (cột thư viện cạnh bảng ở desktop): tên món một dòng riêng cho khỏi bị bóp, dòng
// dưới là giá cùng các nút. Danh sách đủ rộng (từ 340px, VD màn điện thoại) thì gọn một dòng như
// mockup. Khung `@container` nằm ở thẻ <ul> của DishLibrary.
const ROW_CLASS =
  'grid min-h-[52px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1.5 border-b-[1.5px] border-dashed border-line-dash pt-2 pr-2 pb-1 pl-4 [grid-template-areas:"name_name_name"_"price_status_actions"] last:border-b-0 @min-[340px]:py-1 @min-[340px]:[grid-template-areas:"name_status_actions"_"price_status_actions"]';

/** Một món trong "Thư viện món": tên, giá mặc định, nhãn, Thêm vào menu / Sửa / Lưu trữ. */
export function DishLibraryRow({ dish, menuState, onAdd, onEdit, onArchive }: DishLibraryRowProps) {
  const { isBusy, track } = useSaveTracker();

  return (
    <li className={ROW_CLASS}>
      <span className="self-end leading-tight font-bold [grid-area:name]">{dish.name}</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 self-center pt-0.5 text-[12.5px] leading-tight text-ink-muted [grid-area:price] @min-[340px]:self-start">
        Giá mặc định {formatVnd(dish.defaultPrice)}
        {dish.tag && (
          <Chip tone="lua" size="sm" className="whitespace-nowrap">
            {dish.tag}
          </Chip>
        )}
      </span>
      <span className="flex justify-end [grid-area:status]">
        {menuState === 'in-menu' && (
          <span className="px-1.5 text-[12.5px] font-bold text-ink-muted">Đã có</span>
        )}
        {menuState === 'addable' && (
          <Button
            variant="outline"
            size="sm"
            aria-label={`Thêm ${dish.name} vào menu`}
            isBusy={isBusy}
            busyLabel="Đang thêm"
            onClick={() => void track(() => onAdd(dish))}
            className="rounded-md border-2 px-3 font-body text-[13.5px] font-extrabold"
          >
            + Thêm
          </Button>
        )}
      </span>
      <span className="flex justify-end [grid-area:actions]">
        <IconButton label={`Sửa món ${dish.name}`} icon="pencil" onClick={() => onEdit(dish)} />
        <IconButton
          label={`Lưu trữ món ${dish.name}`}
          icon="archive"
          onClick={(event) => onArchive(dish, event.currentTarget)}
        />
      </span>
    </li>
  );
}
