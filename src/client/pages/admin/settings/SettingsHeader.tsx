import { AdminPageHeader, AdminPageTitle } from '@client/components/admin/AdminPageHeader';
import { Button } from '@client/components/ui/button';
import { SETTINGS_FORM_ID } from './settings-form-types';

interface SettingsHeaderProps {
  /** Đã sửa gì chưa: chưa thì nút lưu bị khoá. */
  isDirty: boolean;
  isSaving: boolean;
}

/** Dải đầu trang Cài đặt; nút lưu gửi form nằm bên dưới qua thuộc tính `form`. */
export function SettingsHeader({ isDirty, isSaving }: SettingsHeaderProps) {
  return (
    <AdminPageHeader
      actions={
        <Button
          type="submit"
          form={SETTINGS_FORM_ID}
          disabled={!isDirty}
          isBusy={isSaving}
          busyLabel="Đang lưu…"
          className="h-[46px] rounded-lg border-2 px-[22px]"
        >
          Lưu cài đặt
        </Button>
      }
    >
      <AdminPageTitle>Cài đặt</AdminPageTitle>
    </AdminPageHeader>
  );
}
