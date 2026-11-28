import { ADMIN_NOTE_CLASS } from '@client/components/admin/admin-classes';
import { FormField } from '@client/components/admin/FormField';
import { Input, Select } from '@client/components/ui/input';
import { normalizeAccountName } from '@shared/admin-schemas';
import { BANKS } from '@shared/banks';
import { SettingsCard } from './SettingsCard';
import type { SettingsFormApi } from './settings-form-types';

interface BankSectionProps {
  form: SettingsFormApi;
}

/** Thẻ "Tài khoản nhận tiền": ngân hàng (lưu mã BIN), số tài khoản, tên chủ tài khoản. */
export function BankSection({ form }: BankSectionProps) {
  const { register, setValue, formState } = form;
  const { errors } = formState;
  const accountNameField = register('bankAccountName');

  return (
    <SettingsCard id="settings-bank" title="Tài khoản nhận tiền">
      <FormField id="bank-bin" label="Ngân hàng" error={errors.bankBin?.message}>
        {(a11y) => (
          <Select {...register('bankBin')} {...a11y} className="font-semibold">
            <option value="">Chọn ngân hàng</option>
            {BANKS.map((bank) => (
              <option key={bank.bin} value={bank.bin}>
                {bank.shortName} · {bank.bin}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <FormField id="bank-account-no" label="Số tài khoản" error={errors.bankAccountNo?.message}>
          {(a11y) => (
            <Input
              inputMode="numeric"
              autoComplete="off"
              {...register('bankAccountNo')}
              {...a11y}
              className="font-semibold"
            />
          )}
        </FormField>
        <FormField
          id="bank-account-name"
          label="Tên chủ tài khoản"
          hint="Chữ in hoa, không dấu, như trên app ngân hàng"
          error={errors.bankAccountName?.message}
        >
          {(a11y) => (
            <Input
              autoComplete="off"
              {...accountNameField}
              {...a11y}
              onBlur={(event) => {
                // Gõ "Nguyễn Văn Đức" thì rời ô thành "NGUYEN VAN DUC", như trên app ngân hàng.
                setValue('bankAccountName', normalizeAccountName(event.target.value), {
                  shouldDirty: true,
                  shouldValidate: formState.isSubmitted,
                });
                void accountNameField.onBlur(event);
              }}
              className="font-semibold"
            />
          )}
        </FormField>
      </div>
      <p className={ADMIN_NOTE_CLASS}>
        Phải trùng tài khoản đã liên kết với SePay, nếu không webhook sẽ bị bỏ qua.
      </p>
    </SettingsCard>
  );
}
