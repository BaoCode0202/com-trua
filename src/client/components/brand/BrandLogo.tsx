import { cn } from '@client/lib/utils';

interface BrandMarkProps {
  className?: string;
}

/** Huy hiệu tròn màu son có bát cơm và đôi đũa (header của NinhBinh). */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      className={cn(
        'flex size-[42px] flex-none items-center justify-center rounded-full border-[2.5px] border-ink bg-son shadow-sm sm:size-[50px] sm:shadow-md',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-[22px] stroke-paper-raised sm:size-7"
      >
        <path d="M3 11h18a9 9 0 0 1-18 0Z" />
        <path d="M7 11c.5-2.5 2.6-4 5-4s4.5 1.5 5 4" />
        <path d="M14 2.5l5 5M17 1.5l4 4" />
      </svg>
    </span>
  );
}

interface BrandWordmarkProps {
  className?: string;
}

/**
 * Tên app: "Cơm Trưa" chữ tiêu đề, "nhà mình" chữ viết tay màu son. Cỡ 23/20px ở mobile và
 * 28/24px từ `sm` như mockup; dưới 390px thu nhỏ một nấc để header còn đủ chỗ cho nút bên phải.
 */
export function BrandWordmark({ className }: BrandWordmarkProps) {
  return (
    <span className={cn('flex items-baseline gap-1.5 whitespace-nowrap sm:gap-2', className)}>
      <span className="font-display text-xl font-extrabold text-ink min-[390px]:text-[23px] sm:text-[28px]">
        Cơm Trưa
      </span>
      <span className="font-hand text-lg text-son min-[390px]:text-xl sm:text-2xl">nhà mình</span>
    </span>
  );
}
