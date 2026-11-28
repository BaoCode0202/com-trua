import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import type { SettingsFormValues, settingsFormSchema } from '@shared/admin-schemas';

/** Giá trị trong form Cài đặt trước khi kiểm tra (schema không đổi kiểu nên giống hệt bản sau). */
export type SettingsFormInput = z.input<typeof settingsFormSchema>;

/** Form Cài đặt, truyền xuống từng thẻ (Nhận đơn, Giao cơm, Tài khoản nhận tiền, Phí dịch vụ). */
export type SettingsFormApi = UseFormReturn<SettingsFormInput, unknown, SettingsFormValues>;

export const SETTINGS_FORM_ID = 'settings-form';
