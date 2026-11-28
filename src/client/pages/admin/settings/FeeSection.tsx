import { ADMIN_NOTE_CLASS } from '@client/components/admin/admin-classes';
import { FormField } from '@client/components/admin/FormField';
import { AffixInput } from '@client/components/ui/affix-input';
import { fieldErrorText } from '@client/lib/admin/form-input';
import { parseVndInput } from '@shared/money';
import { SepayUsageBox } from './SepayUsageBox';
import { SettingsCard } from './SettingsCard';
import type { SettingsFormApi } from './settings-form-types';

interface FeeSectionProps {
  form: SettingsFormApi;
}

// "2.000" → 2000; chữ khác thành NaN để schema báo lỗi.
const toAmount = (value: unknown): number => parseVndInput(String(value)) ?? Number.NaN;

/** Thẻ "Phí dịch vụ": phí mỗi đơn, kèm số giao dịch tháng này so với gói SePay Free. */
export function FeeSection({ form }: FeeSectionProps) {
  const { register, formState } = form;

  return (
    <SettingsCard id="settings-fee" title="Phí dịch vụ">
      <FormField
        id="service-fee"
        label="Phí mỗi đơn"
        error={fieldErrorText(formState.errors.serviceFee)}
        className="max-w-[220px]"
      >
        {(a11y) => (
          <AffixInput
            inputMode="numeric"
            autoComplete="off"
            {...register('serviceFee', { setValueAs: toAmount })}
            {...a11y}
            suffix="đ"
            className="font-semibold"
          />
        )}
      </FormField>
      <p className={ADMIN_NOTE_CLASS}>0đ = không thu. Đổi phí chỉ áp dụng cho đơn tạo sau đó.</p>
      <SepayUsageBox />
    </SettingsCard>
  );
}
