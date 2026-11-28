import { Controller } from 'react-hook-form';
import { ADMIN_NOTE_CLASS } from '@client/components/admin/admin-classes';
import { FormField } from '@client/components/admin/FormField';
import { Input } from '@client/components/ui/input';
import { Switch } from '@client/components/ui/switch';
import { fieldErrorText, parseIntegerInput } from '@client/lib/admin/form-input';
import { cn } from '@client/lib/utils';
import { SettingsCard } from './SettingsCard';
import type { SettingsFormApi } from './settings-form-types';

interface SectionProps {
  form: SettingsFormApi;
}

// Hai câu của khung "Quán mở/nghỉ", lấy từ renderVals() của mockup AdminCaiDat.
const SHOP_COPY = {
  open: {
    title: 'Quán đang mở nhận đơn',
    hint: 'Tắt khi quán nghỉ đột xuất, trang đặt cơm sẽ báo nghỉ.',
  },
  closed: {
    title: 'Quán đang nghỉ',
    hint: 'Mọi người thấy "Hôm nay quán nghỉ" và không đặt được.',
  },
} as const;

const toInteger = (value: unknown): number => parseIntegerInput(String(value));

function ShopOpenPanel({ form }: SectionProps) {
  return (
    <Controller
      control={form.control}
      name="isOpen"
      render={({ field }) => {
        const copy = field.value ? SHOP_COPY.open : SHOP_COPY.closed;
        return (
          <div
            className={cn(
              'flex items-center justify-between gap-3 rounded-xl border-2 border-ink px-3.5 py-3',
              field.value ? 'bg-nui-bg' : 'bg-danger-bg',
            )}
          >
            <span className="flex flex-col leading-[1.3]">
              <span className="font-extrabold">{copy.title}</span>
              <span className="text-[13.5px] text-ink-soft">{copy.hint}</span>
            </span>
            <Switch
              aria-label="Quán đang mở nhận đơn"
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              className="mr-1"
            />
          </div>
        );
      }}
    />
  );
}

interface IntegerFieldProps {
  form: SettingsFormApi;
  name: 'paymentWindowMinutes' | 'maxQtyPerOrder' | 'maxOrdersPerDay';
  id: string;
  label: string;
}

/** Ô số nguyên (phút, số suất, số đơn): gõ chữ hay bỏ trống thì báo "Nhập một số nguyên". */
function IntegerField({ form, name, id, label }: IntegerFieldProps) {
  return (
    <FormField id={id} label={label} error={fieldErrorText(form.formState.errors[name])}>
      {(a11y) => (
        <Input
          inputMode="numeric"
          {...form.register(name, { setValueAs: toInteger })}
          {...a11y}
          className="font-semibold"
        />
      )}
    </FormField>
  );
}

/** Thẻ "Nhận đơn": mở/nghỉ, giờ chốt, hạn thanh toán, giới hạn suất và đơn. */
export function OrderingSection({ form }: SectionProps) {
  const { register, formState } = form;
  const { errors } = formState;

  return (
    <SettingsCard id="settings-ordering" title="Nhận đơn">
      <ShopOpenPanel form={form} />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="cutoff-time" label="Giờ chốt đơn" error={errors.cutoffTime?.message}>
          {(a11y) => (
            <Input type="time" {...register('cutoffTime')} {...a11y} className="font-semibold" />
          )}
        </FormField>
        <IntegerField
          form={form}
          name="paymentWindowMinutes"
          id="payment-window"
          label="Hạn thanh toán (phút)"
        />
        <IntegerField form={form} name="maxQtyPerOrder" id="max-qty" label="Tối đa suất / đơn" />
        <IntegerField
          form={form}
          name="maxOrdersPerDay"
          id="max-orders"
          label="Tối đa đơn / người / ngày"
        />
      </div>
      <p className={ADMIN_NOTE_CLASS}>Đổi giờ chốt chỉ áp dụng cho menu tạo sau đó.</p>
    </SettingsCard>
  );
}
