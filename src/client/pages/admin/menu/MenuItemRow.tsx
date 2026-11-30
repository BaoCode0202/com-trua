import { useId } from 'react';
import { IconButton } from '@client/components/admin/IconButton';
import { AffixInput } from '@client/components/ui/affix-input';
import { Chip } from '@client/components/ui/chip';
import { Spinner } from '@client/components/ui/spinner';
import { Switch } from '@client/components/ui/switch';
import { TableCell, TableRow } from '@client/components/ui/table';
import type { AdminMenuItem } from '@client/lib/admin/menu-data';
import { isSoldOut, takenLabel } from '@client/lib/admin/menu-view';
import { cn } from '@client/lib/utils';
import type { InlineField } from './useInlineField';
import { useMenuItemRow, type MenuItemRowOptions } from './useMenuItemRow';

interface MenuItemRowProps extends MenuItemRowOptions {
  isDraft: boolean;
  canEdit: boolean;
}

interface InlineInputProps {
  field: InlineField;
  label: string;
  disabled: boolean;
  suffix?: string;
  placeholder?: string;
  widthClass: string;
}

/** Ô giá / số suất trong bảng, lỗi hiện ngay dưới ô. */
function InlineInput({
  field,
  label,
  disabled,
  suffix,
  placeholder,
  widthClass,
}: InlineInputProps) {
  const errorId = useId();
  return (
    <>
      <AffixInput
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        value={field.text}
        onChange={(event) => field.onChange(event.target.value)}
        onBlur={field.onBlur}
        onKeyDown={field.onKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={field.error ? true : undefined}
        aria-describedby={field.error ? errorId : undefined}
        suffix={suffix}
        frameClassName={cn('rounded-md px-2.5', widthClass)}
        className="font-bold"
      />
      {field.error && (
        // role="alert": rời ô mới hiện lỗi, nên phải đọc lên ngay cho trình đọc màn hình.
        <p
          id={errorId}
          role="alert"
          className="m-0 mt-1 max-w-40 text-[12.5px] leading-snug font-semibold text-son-dark"
        >
          {field.error}
        </p>
      )}
    </>
  );
}

interface NameCellProps {
  item: AdminMenuItem;
  isAvailable: boolean;
  isBusy: boolean;
}

function NameCell({ item, isAvailable, isBusy }: NameCellProps) {
  return (
    <TableCell className={cn('px-2 font-bold', !isAvailable && 'text-ink-muted')}>
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
        {item.name}
        {item.tag && (
          <Chip tone="lua" size="sm" className="whitespace-nowrap">
            {item.tag}
          </Chip>
        )}
        {item.isSwapOnly && (
          <span className="text-xs font-semibold whitespace-nowrap text-ink-muted">
            Chỉ để đổi món, không bán
          </span>
        )}
        {isBusy && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
            <Spinner tone="on-paper" size="sm" />
            Đang lưu…
          </span>
        )}
      </span>
    </TableCell>
  );
}

interface RemoveCellProps {
  item: AdminMenuItem;
  canEdit: boolean;
  isRemoving: boolean;
  onRemove: () => void;
}

/** Nút "Bỏ". Món đã có người đặt: nút bị khoá, kèm chữ "Có đơn" để thấy ngay vì sao. */
function RemoveCell({ item, canEdit, isRemoving, onRemove }: RemoveCellProps) {
  return (
    <TableCell className="py-2 pr-[18px] pl-2 text-right">
      <span className="inline-flex items-center justify-end gap-2">
        {item.hasOrders && (
          <span className="text-xs font-semibold whitespace-nowrap text-ink-muted">Có đơn</span>
        )}
        <IconButton
          label={`Bỏ ${item.name} khỏi menu`}
          icon="trash"
          variant="outlined"
          isBusy={isRemoving}
          disabled={!canEdit || item.hasOrders}
          title={item.hasOrders ? 'Đã có người đặt, chỉ tắt được' : 'Bỏ khỏi menu'}
          onClick={onRemove}
        />
      </span>
    </TableCell>
  );
}

/** Một món trong bảng "Món trong menu": bật/tắt, giá hôm nay, số suất, đã giữ, bỏ khỏi menu. */
export function MenuItemRow({ isDraft, canEdit, ...options }: MenuItemRowProps) {
  const { item } = options;
  const row = useMenuItemRow(options);
  const soldOut = !isDraft && isSoldOut(item);

  return (
    <TableRow
      aria-busy={row.isBusy || undefined}
      className="border-t-[1.5px] border-b-0 border-dashed border-line-dash"
    >
      <TableCell className="py-2 pr-2 pl-[18px]">
        <Switch
          aria-label={`Bán ${item.name}`}
          checked={row.isAvailable}
          onCheckedChange={(next) => void row.toggleAvailable(next)}
          // Món chỉ để đổi món: trang chủ không bao giờ hiện, bật lên cũng không bán được.
          disabled={!canEdit || item.isSwapOnly}
        />
      </TableCell>
      <NameCell item={item} isAvailable={row.isAvailable} isBusy={row.isBusy} />
      <TableCell className="px-2">
        <InlineInput
          field={row.price}
          label={`Giá ${item.name}`}
          disabled={!canEdit}
          suffix="đ"
          widthClass="w-[118px]"
        />
      </TableCell>
      <TableCell className="px-2">
        <InlineInput
          field={row.quota}
          label={`Số suất ${item.name}`}
          disabled={!canEdit}
          placeholder="∞"
          widthClass="w-[76px]"
        />
      </TableCell>
      <TableCell className={cn('px-2 font-bold tabular-nums', soldOut && 'text-son-dark')}>
        {takenLabel(item, isDraft)}
        {soldOut && <span className="sr-only"> (hết suất)</span>}
      </TableCell>
      <RemoveCell
        item={item}
        canEdit={canEdit}
        isRemoving={row.isRemoving}
        onRemove={() => void row.remove()}
      />
    </TableRow>
  );
}
