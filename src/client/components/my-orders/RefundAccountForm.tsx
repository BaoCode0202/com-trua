import { useEffect } from 'react';
import { Button } from '@client/components/ui/button';
import { useSaveRefundAccount } from '@client/hooks/useMyOrders';
import { describeError } from '@client/lib/describe-error';
import { showToast } from '@client/lib/toast';
import { cn } from '@client/lib/utils';
import type { RefundAccount } from '@shared/refund-account';
import { RefundAccountFields } from './RefundAccountFields';
import { useRefundAccountForm } from './useRefundAccountForm';

interface RefundAccountFormProps {
  /** Tài khoản đang lưu, để điền sẵn khi sửa; null khi chưa lưu. */
  account: RefundAccount | null;
  idPrefix: string;
  onSaved: () => void;
  /** Có thì hiện nút phụ bên trái ("Thôi", "Để sau"). */
  onCancel?: () => void;
  cancelLabel?: string;
  /** Đưa con trỏ vào ô đầu tiên khi form hiện ra (bấm "Sửa tài khoản"). */
  autoFocus?: boolean;
  className?: string;
}

/** Form lưu tài khoản nhận hoàn vào hồ sơ (panel "Tài khoản nhận hoàn" và hộp "Lưu ngay"). */
export function RefundAccountForm({
  account,
  idPrefix,
  onSaved,
  onCancel,
  cancelLabel = 'Thôi',
  autoFocus = false,
  className,
}: RefundAccountFormProps) {
  const form = useRefundAccountForm(account);
  const save = useSaveRefundAccount();
  const { setFocus } = form;

  useEffect(() => {
    if (autoFocus) setFocus('bankBin');
  }, [autoFocus, setFocus]);

  async function submit(values: RefundAccount): Promise<void> {
    try {
      await save.mutateAsync(values);
      showToast({ kind: 'success', title: 'Đã lưu tài khoản nhận hoàn' });
      onSaved();
    } catch (error) {
      showToast({ kind: 'error', title: describeError(error) });
    }
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(submit)}
      className={cn('flex flex-col gap-2.5', className)}
    >
      <RefundAccountFields form={form} idPrefix={idPrefix} />
      <div className="mt-1.5 flex gap-2.5">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            className="flex-1 text-[15px]"
            disabled={save.isPending}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
        <Button
          type="submit"
          isBusy={save.isPending}
          busyLabel="Đang lưu…"
          className="grow-[1.4] bg-nui"
        >
          Lưu tài khoản
        </Button>
      </div>
    </form>
  );
}
