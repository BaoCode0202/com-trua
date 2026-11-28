import { ADMIN_NOTE_CLASS } from '@client/components/admin/admin-classes';
import { FormField } from '@client/components/admin/FormField';
import { Input } from '@client/components/ui/input';
import { SettingsCard } from './SettingsCard';
import type { SettingsFormApi } from './settings-form-types';

interface DeliverySectionProps {
  form: SettingsFormApi;
}

/** Thẻ "Giao cơm": nơi giao, giờ giao dự kiến. */
export function DeliverySection({ form }: DeliverySectionProps) {
  const { register, formState } = form;
  const { errors } = formState;

  return (
    <SettingsCard id="settings-delivery" title="Giao cơm">
      <FormField id="delivery-place" label="Nơi giao" error={errors.deliveryPlace?.message}>
        {(a11y) => (
          <Input
            {...register('deliveryPlace')}
            {...a11y}
            autoComplete="off"
            className="font-semibold"
          />
        )}
      </FormField>
      <FormField
        id="delivery-time"
        label="Giờ giao dự kiến"
        error={errors.deliveryTime?.message}
        className="max-w-[200px]"
      >
        {(a11y) => (
          <Input type="time" {...register('deliveryTime')} {...a11y} className="font-semibold" />
        )}
      </FormField>
      <p className={ADMIN_NOTE_CLASS}>Hiện ở trang thành công và trong tin Discord lúc chốt mâm.</p>
    </SettingsCard>
  );
}
