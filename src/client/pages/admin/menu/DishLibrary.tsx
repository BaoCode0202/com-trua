import { useRef, useState, type RefObject } from 'react';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CARD_HEADER_CLASS,
  ADMIN_CARD_TITLE_CLASS,
} from '@client/components/admin/admin-classes';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import { Button } from '@client/components/ui/button';
import { Input } from '@client/components/ui/input';
import { useAdminMenuActions, useDishLibrary } from '@client/hooks/admin/useAdminMenu';
import {
  nextSortValue,
  type AdminDish,
  type AdminMenu,
  type AdminMenuItem,
} from '@client/lib/admin/menu-data';
import { showErrorToast } from '@client/lib/admin/notify';
import { matchesSearch } from '@client/lib/admin/search-text';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import { ArchiveDishDialog } from './ArchiveDishDialog';
import { ArchivedDishes } from './ArchivedDishes';
import { DishDialog } from './DishDialog';
import { DishLibraryRow, type DishMenuState } from './DishLibraryRow';
import { DishLibrarySkeleton } from './MenuSkeletons';

interface DishLibraryProps {
  menuDate: string;
  /** Menu của ngày đang xem; null khi chưa có (hoặc đang tải) thì không có nút "+ Thêm". */
  menu: AdminMenu | null;
  items: AdminMenuItem[];
  /** Thêm món vào menu được không: ngày chưa qua và mâm chưa chốt. */
  canEdit: boolean;
  className?: string;
}

interface DialogTarget {
  open: boolean;
  dish: AdminDish | null;
}

const CLOSED: DialogTarget = { open: false, dish: null };

interface DishListProps {
  dishes: AdminDish[];
  query: string;
  menuStateOf: (dish: AdminDish) => DishMenuState;
  onAdd: (dish: AdminDish) => Promise<void>;
  onEdit: (dish: AdminDish) => void;
  onArchive: (dish: AdminDish, opener: HTMLElement) => void;
}

function DishList({ dishes, query, menuStateOf, onAdd, onEdit, onArchive }: DishListProps) {
  const visible = dishes.filter((dish) => matchesSearch(dish.name, query));
  if (dishes.length === 0) {
    return (
      <p className="m-0 px-4 py-6 text-sm text-ink-soft">
        Thư viện chưa có món nào. Bấm &quot;+ Món mới&quot; để thêm nhé.
      </p>
    );
  }
  if (visible.length === 0) {
    return (
      <p className="m-0 px-4 py-6 text-sm text-ink-soft">
        Không có món nào khớp &quot;{query.trim()}&quot;.
      </p>
    );
  }
  return (
    <ul className="@container m-0 list-none p-0">
      {visible.map((dish) => (
        <DishLibraryRow
          key={dish.id}
          dish={dish}
          menuState={menuStateOf(dish)}
          onAdd={onAdd}
          onEdit={onEdit}
          onArchive={onArchive}
        />
      ))}
    </ul>
  );
}

interface LibraryHeaderProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  onNewDish: () => void;
}

function LibraryHeader({ headingRef, onNewDish }: LibraryHeaderProps) {
  return (
    <div className={cn(ADMIN_CARD_HEADER_CLASS, 'flex-nowrap px-4')}>
      <h2
        id="dish-library-title"
        ref={headingRef}
        tabIndex={-1}
        className={cn(ADMIN_CARD_TITLE_CLASS, 'outline-none')}
      >
        Thư viện món
      </h2>
      <Button
        variant="ink"
        size="sm"
        onClick={onNewDish}
        className="rounded-md px-3 font-body text-[13.5px] font-bold shadow-none"
      >
        + Món mới
      </Button>
    </div>
  );
}

interface LibrarySearchProps {
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

/** Ô tìm món: không phân biệt hoa thường, gõ không dấu vẫn ra. */
function LibrarySearch({ query, onQueryChange, searchRef }: LibrarySearchProps) {
  return (
    <div className="border-b-[1.5px] border-dashed border-line-dash px-4 py-3">
      <label htmlFor="dish-search" className="sr-only">
        Tìm món
      </label>
      <Input
        ref={searchRef}
        id="dish-search"
        type="search"
        placeholder="Tìm món…"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        className="rounded-md"
      />
    </div>
  );
}

/** "Thư viện món" (AdminMenu): tìm món, thêm vào menu, thêm/sửa/lưu trữ món. */
export function DishLibrary({ menuDate, menu, items, canEdit, className }: DishLibraryProps) {
  const libraryQuery = useDishLibrary();
  const { addItem } = useAdminMenuActions(menuDate);
  const [query, setQuery] = useState('');
  const [dishDialog, setDishDialog] = useState<DialogTarget>(CLOSED);
  const [archiveDialog, setArchiveDialog] = useState<DialogTarget>(CLOSED);
  const searchRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const archiveOpenerRef = useRef<HTMLElement | null>(null);

  const dishIdsInMenu = new Set(items.map((item) => item.dishId));
  const canAdd = menu !== null && canEdit;
  const menuStateOf = (dish: AdminDish): DishMenuState => {
    if (dishIdsInMenu.has(dish.id)) return 'in-menu';
    return canAdd ? 'addable' : 'hidden';
  };

  async function addToMenu(dish: AdminDish): Promise<void> {
    if (!menu) return;
    try {
      await addItem.mutateAsync({ menuId: menu.id, dish, sort: nextSortValue(items) });
      showToast({ kind: 'info', title: `Đã thêm ${dish.name} vào menu` });
      // Nút "+ Thêm" vừa thành chữ "Đã có": đưa focus về ô tìm để thêm món tiếp.
      searchRef.current?.focus();
    } catch (error) {
      showErrorToast(`Chưa thêm được ${dish.name} vào menu`, error);
    }
  }

  function openArchive(dish: AdminDish, opener: HTMLElement): void {
    archiveOpenerRef.current = opener;
    setArchiveDialog({ open: true, dish });
  }

  return (
    <aside aria-labelledby="dish-library-title" className={cn(ADMIN_CARD_CLASS, className)}>
      <LibraryHeader
        headingRef={headingRef}
        onNewDish={() => setDishDialog({ open: true, dish: null })}
      />
      <LibrarySearch query={query} onQueryChange={setQuery} searchRef={searchRef} />
      {libraryQuery.isPending && <DishLibrarySkeleton />}
      {libraryQuery.isError && (
        <QueryErrorNotice
          title="Chưa tải được thư viện món"
          error={libraryQuery.error}
          onRetry={() => void libraryQuery.refetch()}
          isRetrying={libraryQuery.isRefetching}
          className="m-4"
        />
      )}
      {libraryQuery.isSuccess && (
        <DishList
          dishes={libraryQuery.data}
          query={query}
          menuStateOf={menuStateOf}
          onAdd={addToMenu}
          onEdit={(dish) => setDishDialog({ open: true, dish })}
          onArchive={openArchive}
        />
      )}
      <ArchivedDishes fallbackFocusRef={headingRef} />
      <DishDialog
        open={dishDialog.open}
        dish={dishDialog.dish}
        onOpenChange={(open) => setDishDialog((current) => ({ ...current, open }))}
      />
      <ArchiveDishDialog
        open={archiveDialog.open}
        dish={archiveDialog.dish}
        onOpenChange={(open) => setArchiveDialog((current) => ({ ...current, open }))}
        openerRef={archiveOpenerRef}
        fallbackFocusRef={headingRef}
      />
    </aside>
  );
}
