import { useId, type ReactNode } from 'react';
import { QueryErrorNotice } from '@client/components/admin/QueryErrorNotice';
import { Select } from '@client/components/ui/input';
import { Skeleton } from '@client/components/ui/skeleton';
import { useAdminMenuDay, useDishLibrary } from '@client/hooks/admin/useAdminMenu';
import type { BoardLine } from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import {
  catalogTargets,
  menuTargets,
  portionsLeftLabel,
  swapLineLabel,
  type SwapChoice,
} from './swap-view';

// Các ô của hộp "Đổi món": chọn dòng món cần đổi, chọn món thay (thực đơn hôm nay hoặc danh mục).

const LEGEND_CLASS = 'mb-1.5 p-0 text-[13.5px] font-bold';

interface ChoiceRadioProps {
  name: string;
  value: string;
  isChecked: boolean;
  onSelect: () => void;
  label: string;
  hint?: string;
}

/**
 * Một lựa chọn dạng thẻ: ô tròn gốc của trình duyệt (phím mũi tên đi trong nhóm), cao 44px. Tên là
 * món, số suất còn là phần mô tả (trình đọc màn hình: "Gà rang gừng, còn 3 suất").
 */
function ChoiceRadio({ name, value, isChecked, onSelect, label, hint }: ChoiceRadioProps) {
  const labelId = useId();
  const hintId = useId();
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border-2 px-3 py-1.5',
        isChecked
          ? 'border-ink bg-paper-deep'
          : 'border-line-dash bg-paper-raised hover:border-ink',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={isChecked}
        onChange={onSelect}
        aria-labelledby={labelId}
        aria-describedby={hint ? hintId : undefined}
        className="size-4.5 flex-none accent-nui"
      />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2">
        <span id={labelId} className="font-bold">
          {label}
        </span>
        {hint && (
          <span id={hintId} className="ml-auto text-[13px] text-ink-muted">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

interface LinePickerProps {
  lines: readonly BoardLine[];
  selectedId: number;
  onSelect: (line: BoardLine) => void;
}

/** "Món cần đổi": mỗi dòng của đơn một lựa chọn; dòng đã đổi ghi "(đổi từ …)". */
export function LinePicker({ lines, selectedId, onSelect }: LinePickerProps) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className={LEGEND_CLASS}>Món cần đổi</legend>
      {lines.map((line) => (
        <ChoiceRadio
          key={line.id}
          name="swap-line"
          value={String(line.id)}
          isChecked={line.id === selectedId}
          onSelect={() => onSelect(line)}
          label={swapLineLabel(line)}
        />
      ))}
    </fieldset>
  );
}

interface TargetPickerProps {
  menuDate: string;
  line: BoardLine;
  choice: SwapChoice | null;
  onChoose: (choice: SwapChoice | null) => void;
}

function TargetsLoading() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-1.5">
      <span className="sr-only">Đang tải món để đổi…</span>
      <Skeleton tone="raised" className="h-11 w-full rounded-lg" />
      <Skeleton tone="raised" className="h-11 w-full rounded-lg" />
    </div>
  );
}

function Fieldset({ children }: { children: ReactNode }) {
  return (
    <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
      <legend className={LEGEND_CLASS}>Đổi sang</legend>
      {children}
    </fieldset>
  );
}

/**
 * "Đổi sang": món trong thực đơn hôm nay (kèm số suất còn; món hết vẫn chọn được vì quán đã nhận
 * làm), rồi ô "Món khác của quán" lấy từ danh mục. Chọn bên này thì bỏ chọn bên kia.
 */
export function TargetPicker({ menuDate, line, choice, onChoose }: TargetPickerProps) {
  const dayQuery = useAdminMenuDay(menuDate);
  const dishesQuery = useDishLibrary();

  if (dayQuery.isPending || dishesQuery.isPending) {
    return (
      <Fieldset>
        <TargetsLoading />
      </Fieldset>
    );
  }
  const failed = dayQuery.isError ? dayQuery : dishesQuery.isError ? dishesQuery : null;
  if (failed) {
    return (
      <Fieldset>
        <QueryErrorNotice
          title="Chưa tải được danh sách món"
          error={failed.error}
          onRetry={() => void failed.refetch()}
          isRetrying={failed.isFetching}
        />
      </Fieldset>
    );
  }

  const items = dayQuery.data?.items ?? [];
  const onMenu = menuTargets(items, line);
  const catalog = catalogTargets(dishesQuery.data ?? [], items);
  return (
    <Fieldset>
      {onMenu.map((item) => (
        <ChoiceRadio
          key={item.id}
          name="swap-target"
          value={String(item.id)}
          isChecked={choice?.kind === 'menu' && choice.menuItemId === item.id}
          onSelect={() => onChoose({ kind: 'menu', menuItemId: item.id, name: item.name })}
          label={item.name}
          hint={portionsLeftLabel(item)}
        />
      ))}
      {catalog.length > 0 && (
        <label className="mt-1 flex flex-col gap-1">
          <span className="text-[13.5px] font-semibold text-ink-soft">Món khác của quán</span>
          <Select
            value={choice?.kind === 'dish' ? String(choice.dishId) : ''}
            onChange={(event) => {
              const dish = catalog.find((candidate) => String(candidate.id) === event.target.value);
              onChoose(dish ? { kind: 'dish', dishId: dish.id, name: dish.name } : null);
            }}
            className="font-semibold"
          >
            <option value="">Chọn món ngoài thực đơn</option>
            {catalog.map((dish) => (
              <option key={dish.id} value={dish.id}>
                {dish.name}
              </option>
            ))}
          </Select>
        </label>
      )}
    </Fieldset>
  );
}
