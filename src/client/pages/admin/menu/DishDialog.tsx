import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState, type RefObject } from 'react';
import { useForm, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { FormField } from '@client/components/admin/FormField';
import { AffixInput } from '@client/components/ui/affix-input';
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
import { IconBadge } from '@client/components/ui/icon-badge';
import { Input } from '@client/components/ui/input';
import { useDishActions } from '@client/hooks/admin/useAdminMenu';
import { dishFormDefaults } from '@client/lib/admin/form-input';
import type { AdminDish } from '@client/lib/admin/menu-data';
import { describeError } from '@client/lib/describe-error';
import { showToast } from '@client/lib/toast';
import { dishFormSchema, type DishFormInput, type DishFormValues } from '@shared/admin-schemas';

interface DishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = thêm món mới. */
  dish: AdminDish | null;
}

interface DishFormProps {
  dish: AdminDish | null;
  nameInputRef: RefObject<HTMLInputElement | null>;
  onSaved: () => void;
}

interface DishFormFieldsProps {
  register: UseFormRegister<DishFormInput>;
  errors: FieldErrors<DishFormInput>;
  nameInputRef: RefObject<HTMLInputElement | null>;
}

/** Ba ô của form món: tên, giá mặc định, nhãn. */
function DishFormFields({ register, errors, nameInputRef }: DishFormFieldsProps) {
  const nameField = register('name');
  return (
    <>
      <FormField id="dish-name" label="Tên món" error={errors.name?.message}>
        {(a11y) => (
          <Input
            {...nameField}
            {...a11y}
            ref={(element) => {
              nameField.ref(element);
              nameInputRef.current = element;
            }}
            autoComplete="off"
            className="font-semibold"
          />
        )}
      </FormField>
      <FormField id="dish-price" label="Giá mặc định" error={errors.defaultPrice?.message}>
        {(a11y) => (
          <AffixInput
            {...register('defaultPrice')}
            {...a11y}
            inputMode="numeric"
            autoComplete="off"
            placeholder="VD 40.000"
            suffix="đ"
            className="font-semibold"
          />
        )}
      </FormField>
      <FormField
        id="dish-tag"
        label="Nhãn (tuỳ chọn, VD Đặc sản Ninh Bình)"
        error={errors.tag?.message}
      >
        {(a11y) => (
          <Input {...register('tag')} {...a11y} autoComplete="off" className="font-semibold" />
        )}
      </FormField>
    </>
  );
}

/** Ruột hộp thoại món. Mỗi lần mở là một form mới (hộp đóng thì gỡ ruột). */
function DishForm({ dish, nameInputRef, onSaved }: DishFormProps) {
  const { saveDish } = useDishActions();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DishFormInput, unknown, DishFormValues>({
    resolver: zodResolver(dishFormSchema),
    defaultValues: dishFormDefaults(dish),
  });

  async function onSubmit(values: DishFormValues): Promise<void> {
    setSubmitError(null);
    try {
      await saveDish.mutateAsync({ id: dish?.id ?? null, values });
      showToast({
        kind: 'success',
        title: dish ? `Đã lưu món ${values.name}` : `Đã thêm ${values.name} vào thư viện`,
      });
      onSaved();
    } catch (error) {
      // Trùng tên món là lỗi database: describeError đổi ra câu dễ hiểu.
      setSubmitError(describeError(error));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
      <DialogHeader>
        <span className="flex items-center gap-3">
          <IconBadge icon={dish ? 'pencil' : 'plus'} tone="nui" size="md" />
          <DialogTitle className="text-xl">{dish ? 'Sửa món' : 'Thêm món mới'}</DialogTitle>
        </span>
        <DialogCloseButton className="-mt-0.5 -mr-0.5" />
      </DialogHeader>
      <DialogDescription className="text-sm">
        Giá mặc định là giá điền sẵn khi thêm món vào menu, sửa riêng từng ngày được.
      </DialogDescription>
      <DishFormFields register={register} errors={errors} nameInputRef={nameInputRef} />
      {submitError && (
        <p
          role="alert"
          className="m-0 rounded-lg border-2 border-son bg-danger-bg px-3 py-2 text-sm font-semibold text-danger-ink"
        >
          {submitError}
        </p>
      )}
      <DialogFooter>
        <DialogClose render={<Button variant="outline" />}>Hủy</DialogClose>
        <Button type="submit" isBusy={saveDish.isPending} busyLabel="Đang lưu…">
          Lưu món
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Hộp thoại thêm/sửa món trong thư viện (mockup chưa vẽ: dựng theo hộp thoại có form ở ThongBao). */
export function DishDialog({ open, onOpenChange, dish }: DishDialogProps) {
  const nameInputRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus={nameInputRef} className="max-w-[420px]">
        <DishForm
          key={dish?.id ?? 'new'}
          dish={dish}
          nameInputRef={nameInputRef}
          onSaved={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
