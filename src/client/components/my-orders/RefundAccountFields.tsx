import { FormField } from '@client/components/ui/form-field';
import { BankSelect } from '@client/components/bank/BankSelect';
import { Input } from '@client/components/ui/input';
import { normalizeAccountName } from '@shared/bank-account';
import type { RefundAccountFormApi } from './useRefundAccountForm';

interface RefundAccountFieldsProps {
  form: RefundAccountFormApi;
  /** Tiền tố id: panel bên cạnh, hộp "Lưu ngay" và hộp hủy đơn có thể cùng nằm trên trang. */
  idPrefix: string;
}

/** Ba ô Ngân hàng, Số tài khoản, Tên chủ tài khoản (mockup DonCuaToi, ThongBao). */
export function RefundAccountFields({ form, idPrefix }: RefundAccountFieldsProps) {
  const { register, setValue, formState } = form;
  const { errors } = formState;
  // Đăng ký theo đúng thứ tự trên form: gửi lỗi thì con trỏ nhảy vào ô sai đầu tiên.
  const bankField = register('bankBin');
  const accountNoField = register('accountNo');
  const accountNameField = register('accountName');

  return (
    <>
      <FormField id={`${idPrefix}-bank`} label="Ngân hàng" error={errors.bankBin?.message}>
        {(a11y) => <BankSelect {...bankField} {...a11y} />}
      </FormField>
      <FormField id={`${idPrefix}-no`} label="Số tài khoản" error={errors.accountNo?.message}>
        {(a11y) => (
          <Input
            inputMode="numeric"
            autoComplete="off"
            placeholder="VD: 0123456789"
            {...accountNoField}
            {...a11y}
          />
        )}
      </FormField>
      <FormField
        id={`${idPrefix}-name`}
        label="Tên chủ tài khoản"
        error={errors.accountName?.message}
      >
        {(a11y) => (
          <Input
            autoComplete="off"
            placeholder="VIẾT HOA, KHÔNG DẤU"
            {...accountNameField}
            {...a11y}
            onBlur={(event) => {
              // Gõ "Nguyễn Văn Trung" thì rời ô thành "NGUYEN VAN TRUNG", như trên app ngân hàng.
              setValue('accountName', normalizeAccountName(event.target.value), {
                shouldDirty: true,
                shouldValidate: formState.isSubmitted,
              });
              void accountNameField.onBlur(event);
            }}
          />
        )}
      </FormField>
    </>
  );
}
