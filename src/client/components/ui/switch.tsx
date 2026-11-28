import { Switch as SwitchPrimitive } from '@base-ui/react/switch';
import { cn } from '@client/lib/utils';

/**
 * Công tắc bật/tắt (VD "Quán mở/nghỉ" ở trang cài đặt): bật thì nền xanh núi.
 * Phần nhìn thấy cao 30px; lớp ::after nới vùng bấm lên 44px. Luôn có nhãn đi kèm
 * (bọc trong <label> hoặc đặt `aria-label`).
 */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        'relative inline-flex h-[30px] w-[54px] flex-none cursor-pointer items-center rounded-full border-2 border-ink bg-paper-deep shadow-sm after:absolute after:-inset-x-1 after:-inset-y-2.5 data-checked:bg-nui data-disabled:cursor-not-allowed data-disabled:border-dashed data-disabled:border-ink-faint data-disabled:shadow-none',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block size-5 translate-x-[3px] rounded-full border-2 border-ink bg-paper-raised transition-transform duration-150 ease-out data-checked:translate-x-[27px]" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
