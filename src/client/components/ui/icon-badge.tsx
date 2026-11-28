import { cn } from '@client/lib/utils';
import { Icon, type IconName } from './icon';

/** Màu nền của huy hiệu; màu nét icon đi theo để đủ tương phản. */
export type BadgeTone = 'son' | 'nui' | 'men-lam' | 'ink' | 'lua' | 'lua-bg';
type BadgeSize = 'sm' | 'md' | 'lg';

interface IconBadgeProps {
  icon: IconName;
  tone: BadgeTone;
  size?: BadgeSize;
  className?: string;
}

const TONE_CLASS: Readonly<Record<BadgeTone, string>> = {
  son: 'bg-son text-paper-raised',
  nui: 'bg-nui text-paper-raised',
  'men-lam': 'bg-men-lam text-paper-raised',
  ink: 'bg-ink text-paper-raised',
  lua: 'bg-lua text-ink',
  'lua-bg': 'bg-lua-bg text-ink',
};

// sm: toast (42px) · md: hộp thoại có form (46px) · lg: hộp thoại xác nhận (52px)
const SIZE_CLASS: Readonly<Record<BadgeSize, { box: string; icon: string }>> = {
  sm: { box: 'size-[42px] border-2', icon: 'size-[22px]' },
  md: { box: 'size-[46px] border-[2.5px]', icon: 'size-[22px]' },
  lg: { box: 'size-[52px] border-[2.5px]', icon: 'size-[26px]' },
};

/** Huy hiệu tròn viền mực có icon, đứng đầu toast và hộp thoại (ThongBao). */
export function IconBadge({ icon, tone, size = 'lg', className }: IconBadgeProps) {
  const sizeClass = SIZE_CLASS[size];

  return (
    <span
      className={cn(
        'flex flex-none items-center justify-center rounded-full border-ink',
        TONE_CLASS[tone],
        sizeClass.box,
        className,
      )}
    >
      <Icon name={icon} className={sizeClass.icon} />
    </span>
  );
}
