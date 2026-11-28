import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@client/lib/utils';

/**
 * Hiệu ứng bấm của nút có bóng đổ khối: rê chuột thì nhích lên, bấm thì lún xuống đè mất bóng.
 * Chỉ transform được chuyển động; bóng đổi tức thì.
 */
export const PRESSABLE_CLASS =
  'transition-transform duration-100 ease-out hover:-translate-x-px hover:-translate-y-px active:translate-x-0.5 active:translate-y-0.5 active:shadow-none';

// Nút bị khoá (không phải đang xử lý): viền gạch, nền trong, như "Hết rồi" và "Đã chốt mâm".
const LOCKED_CLASS =
  'disabled:not-data-busy:cursor-not-allowed disabled:not-data-busy:border-dashed disabled:not-data-busy:border-ink-faint disabled:not-data-busy:bg-transparent disabled:not-data-busy:text-ink-muted disabled:not-data-busy:shadow-none';

/** Kiểu nút của design system (PLAN mục 14.3, mockup NinhBinh, ThongBao, TrangThaiTai). */
const buttonStyles = cva(
  [
    'inline-flex shrink-0 cursor-pointer items-center justify-center border-ink whitespace-nowrap no-underline select-none',
    'disabled:pointer-events-none data-busy:cursor-progress data-busy:opacity-92',
    PRESSABLE_CLASS,
    LOCKED_CLASS,
  ],
  {
    variants: {
      variant: {
        /** Đỏ son: hành động chính ("Đặt cơm thôi!", "Hủy đơn"). */
        primary: 'border-[2.5px] bg-son text-paper-raised',
        /** Mực: nút "Chọn" trên thẻ món, bóng xanh núi. */
        ink: 'border-2 bg-ink text-paper-raised',
        /** Viền mực trên giấy nổi: hành động phụ ("Giữ đơn", "Đăng nhập"). */
        outline: 'border-[2.5px] bg-paper-raised text-ink',
        /** Xanh nhạt: lưu ở các trang admin ("Đang lưu…"). */
        soft: 'border-2 bg-nui-bg text-nui-dark',
        /** Chỉ có chữ: hành động nhẹ, không viền. */
        text: 'border-0 bg-transparent text-son-dark underline decoration-2 underline-offset-4 hover:text-son',
      },
      size: {
        lg: 'h-[58px] gap-2.5 rounded-2xl px-6 font-display text-[21px] font-extrabold',
        md: 'h-12 gap-2 rounded-xl px-[18px] font-display text-base font-extrabold',
        sm: 'h-11 gap-2 rounded-xl px-4 font-display text-[15px] font-extrabold',
        /** Viên thuốc 44px, chữ nội dung: "Chọn", "Đăng nhập" trên header. */
        pill: 'h-11 gap-1.5 rounded-full px-4 text-[15px] font-extrabold',
      },
    },
    compoundVariants: [
      { variant: 'primary', size: 'lg', class: 'shadow-lg' },
      { variant: 'primary', size: 'md', class: 'shadow-md' },
      { variant: 'outline', size: 'lg', class: 'shadow-lg' },
      { variant: 'outline', size: 'pill', class: 'border-2 font-bold shadow-sm' },
      { variant: 'ink', class: 'shadow-sm shadow-nui' },
      { variant: 'soft', class: 'rounded-lg font-body text-sm' },
      { variant: 'text', class: 'h-auto min-h-11 px-1 font-body font-bold' },
    ],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonStyles>;

/**
 * Class của nút, đã gộp class xung đột (biến thể kết hợp thắng). Dùng cho <Button>, và cho <Link>
 * cần trông như nút: `className={buttonVariants({ ... })}`.
 */
export function buttonVariants(props?: ButtonVariantProps): string {
  return cn(buttonStyles(props));
}
