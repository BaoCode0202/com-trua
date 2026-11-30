import { useState, type FormEvent } from 'react';
import { Button } from '@client/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/components/ui/dialog';
import type { IconName } from '@client/components/ui/icon';
import { IconBadge, type BadgeTone } from '@client/components/ui/icon-badge';
import { showErrorToast } from '@client/lib/admin/notify';
import { NoteField } from './NoteField';
import { SimulatedChip } from './OrdersParts';
import { isTerminalError } from './orders-view';
import type { RowDialog } from './useRowDialog';

/** Chữ của hộp cho một dòng cụ thể. */
export interface ReasonCopy {
  icon: IconName;
  tone: BadgeTone;
  title: string;
  description: string;
  /** Nhãn ô lý do, VD "Lý do bỏ qua". */
  noteLabel: string;
  placeholder: string;
  /** Nút làm (bên phải, màu son), VD "Bỏ qua", "Ghi nhận". */
  submitLabel: string;
  /** Tiêu đề toast lỗi, VD "Chưa bỏ qua được GD 92800". */
  errorTitle: string;
  isSimulated: boolean;
}

/** Schema `{ note }` dùng chung (src/shared/admin-operations.ts): lý do bắt buộc, 1–200 ký tự. */
export interface NoteSchema {
  safeParse: (
    data: unknown,
  ) =>
    | { success: true; data: { note: string } }
    | { success: false; error: { issues: readonly { message: string }[] } };
}

interface ReasonDialogProps<T> {
  dialog: RowDialog<T>;
  keyOf: (item: T) => string | number;
  copyOf: (item: T) => ReasonCopy;
  schema: NoteSchema;
  isPending: boolean;
  /** Gửi lý do (đã kiểm tra); xong việc thì tự báo toast. Lỗi thì ném ra để hộp báo. */
  onSubmit: (item: T, note: string) => Promise<void>;
}

interface ReasonFormProps<T> extends Omit<ReasonDialogProps<T>, 'dialog' | 'keyOf'> {
  item: T;
  onDone: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}

function ReasonForm<T>({
  item,
  copyOf,
  schema,
  isPending,
  onSubmit,
  onDone,
  onDirtyChange,
}: ReasonFormProps<T>) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const copy = copyOf(item);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = schema.safeParse({ note });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Ghi lý do rồi mới làm được nhé');
      return;
    }
    setError(null);
    try {
      await onSubmit(item, parsed.data.note);
      onDone();
    } catch (submitError) {
      showErrorToast(copy.errorTitle, submitError);
      // Dòng đã được xử lý ở nơi khác: thử lại vô ích, đóng hộp (danh sách đã tải lại).
      if (isTerminalError(submitError)) onDone();
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
      <DialogHeader>
        <IconBadge icon={copy.icon} tone={copy.tone} />
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogTitle>{copy.title}</DialogTitle>
      {copy.isSimulated && <SimulatedChip className="self-start" />}
      <DialogDescription>{copy.description}</DialogDescription>
      <NoteField
        label={copy.noteLabel}
        value={note}
        isRequired
        placeholder={copy.placeholder}
        error={error}
        onChange={(value) => {
          setNote(value);
          onDirtyChange(value.trim() !== '');
        }}
      />
      <DialogFooter>
        <DialogClose disabled={isPending} render={<Button variant="outline" />}>
          Thôi
        </DialogClose>
        <Button type="submit" isBusy={isPending} busyLabel="Đang lưu…">
          {copy.submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Hộp có lý do bắt buộc: bỏ qua giao dịch chưa khớp, bỏ qua hoặc ghi nhận giao dịch nghi trùng.
 * Đã gõ lý do hoặc đang lưu thì bấm ra nền không đóng hộp.
 */
export function ReasonDialog<T>({ dialog, keyOf, ...formProps }: ReasonDialogProps<T>) {
  const [isDirty, setIsDirty] = useState(false);
  const { isPending } = formProps;
  return (
    <Dialog
      open={dialog.isOpen}
      disablePointerDismissal={isDirty || isPending}
      onOpenChange={(open) => (isPending ? undefined : dialog.setOpen(open))}
      onOpenChangeComplete={(open) => {
        if (open) return;
        setIsDirty(false);
        dialog.onClosed();
      }}
    >
      <DialogContent finalFocus={dialog.focusAfterClose} className="max-w-[420px]">
        {dialog.item && (
          <ReasonForm
            key={keyOf(dialog.item)}
            item={dialog.item}
            {...formProps}
            onDone={() => dialog.setOpen(false)}
            onDirtyChange={setIsDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
