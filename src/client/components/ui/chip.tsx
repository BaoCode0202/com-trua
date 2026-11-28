import type { ReactNode } from 'react';
import { cn } from '@client/lib/utils';

/**
 * - `paper`: nhãn thông tin trên giấy nổi ("Quét QR là xong, tự xác nhận", mẹo ở màn chờ)
 * - `special`: như `paper` nhưng chữ son đậm ("Đặc sản Ninh Bình")
 * - `lua`: cảnh báo nhẹ trên nền vàng lúa ("Còn 3 suất · nhanh tay nhé!")
 * - `nui`: số đếm trên nền xanh núi, không viền ("3/10 suất")
 * - `plain`: số đếm trên giấy nổi, không viền (trong dải tiêu đề xanh)
 */
type ChipTone = 'paper' | 'special' | 'lua' | 'nui' | 'plain';
/** `sm`: nhãn nhỏ trong thẻ món mobile. */
type ChipSize = 'md' | 'sm';

interface ChipProps {
  tone?: ChipTone;
  size?: ChipSize;
  /** Icon trang trí đứng trước chữ. */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

const BORDERED = 'border-2 border-ink shadow-sm';

// Padding và cỡ chữ của cỡ `md` đi theo từng loại, đúng số trong mockup NinhBinh.
const TONE_CLASS: Readonly<Record<ChipTone, string>> = {
  paper: cn(
    BORDERED,
    'gap-2 bg-paper-raised py-[7px] pr-3.5 pl-2.5 text-sm font-semibold text-ink',
  ),
  special: cn(
    BORDERED,
    'gap-1.5 bg-paper-raised py-[5px] pr-3 pl-[9px] text-[13px] font-extrabold text-son-dark',
  ),
  lua: cn(BORDERED, 'gap-1.5 bg-lua-bg px-3 py-[5px] text-[13px] font-extrabold text-lua-ink'),
  nui: 'gap-1.5 bg-nui px-2.5 py-0.5 text-[12.5px] font-extrabold text-paper-raised',
  plain: 'gap-1.5 bg-paper-raised px-3 py-[3px] text-[13px] font-extrabold text-nui-dark',
};

const SIZE_CLASS: Readonly<Record<ChipSize, string>> = {
  md: '',
  sm: 'gap-1 border-[1.5px] px-2 py-px text-[11.5px] shadow-none',
};

/** Nhãn hình viên thuốc. Không bấm được; cần bấm thì dùng <Button size="pill">. */
export function Chip({ tone = 'paper', size = 'md', icon, className, children }: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full leading-snug',
        TONE_CLASS[tone],
        SIZE_CLASS[size],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
