import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ADMIN_MAIN_CLASS } from '@client/components/admin/admin-classes';
import { useSaveSettings } from '@client/hooks/admin/useAdminSettings';
import { showErrorToast } from '@client/lib/admin/notify';
import { showToast } from '@client/lib/toast';
import {
  settingsFormSchema,
  settingsFormToRow,
  settingsRowToForm,
  type SettingsFormValues,
  type SettingsRow,
} from '@shared/admin-schemas';
import { BankSection } from './BankSection';
import { DeliverySection } from './DeliverySection';
import { FeeSection } from './FeeSection';
import { OrderingSection } from './OrderingSection';
import { SettingsHeader } from './SettingsHeader';
import { SETTINGS_FORM_GRID_CLASS } from './settings-layout';
import { SETTINGS_FORM_ID, type SettingsFormInput } from './settings-form-types';

interface SettingsFormProps {
  /** Dòng `settings` vừa tải: giá trị ban đầu của form. */
  row: SettingsRow;
}

/**
 * Cả trang Cài đặt là một form: nút "Lưu cài đặt" trên đầu trang chỉ bấm được khi đã sửa gì đó.
 * Lưu xong thì lấy giá trị vừa lưu làm mốc mới; có lỗi thì RHF đưa focus tới ô lỗi đầu tiên.
 */
export function SettingsForm({ row }: SettingsFormProps) {
  const saveSettings = useSaveSettings();
  const form = useForm<SettingsFormInput, unknown, SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: settingsRowToForm(row),
  });

  async function onSubmit(values: SettingsFormValues): Promise<void> {
    const savedRow = settingsFormToRow(values);
    try {
      await saveSettings.mutateAsync(savedRow);
      showToast({ kind: 'success', title: 'Đã lưu cài đặt' });
      form.reset(settingsRowToForm(savedRow));
    } catch (error) {
      showErrorToast('Chưa lưu được cài đặt', error);
    }
  }

  return (
    <>
      <SettingsHeader isDirty={form.formState.isDirty} isSaving={form.formState.isSubmitting} />
      <main className={ADMIN_MAIN_CLASS}>
        <form
          id={SETTINGS_FORM_ID}
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className={SETTINGS_FORM_GRID_CLASS}
        >
          <OrderingSection form={form} />
          <DeliverySection form={form} />
          <BankSection form={form} />
          <FeeSection form={form} />
        </form>
      </main>
    </>
  );
}
