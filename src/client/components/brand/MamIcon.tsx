import { cn } from '@client/lib/utils';

interface MamIconProps {
  className?: string;
}

/** Icon mâm cơm có lồng bàn (khối "Mâm của bạn" trong NinhBinh). Màu nét lấy theo `currentColor`. */
export function MamIcon({ className }: MamIconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('block size-[30px] flex-none', className)}
    >
      <ellipse cx="16" cy="20" rx="14" ry="6" />
      <path d="M2 20v2c0 3.3 6.3 6 14 6s14-2.7 14-6v-2" />
      <path d="M9 18c0-4 3-7 7-7s7 3 7 7" />
      <path d="M16 11V8" />
    </svg>
  );
}
