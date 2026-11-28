import { cn } from '@client/lib/utils';
import { ART } from './palette';

interface ThuyenNanProps {
  className?: string;
}

/** Thuyền nan nhỏ chở bát cơm, nhấp nhô trên sông (màn chờ TaiTrang). Chỉ để trang trí. */
export function ThuyenNan({ className }: ThuyenNanProps) {
  return (
    <svg
      viewBox="0 0 120 52"
      aria-hidden="true"
      className={cn('block h-auto w-[120px] animate-bob', className)}
    >
      <path
        d="M4 38C30 50 90 50 116 38L108 46C90 54 30 54 12 46Z"
        fill={ART.boat}
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M66 38L63 18H75L77 38Z"
        fill={ART.rower}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="70" cy="13" r="4.5" fill={ART.skin} stroke={ART.ink} strokeWidth="1.4" />
      <path
        d="M56 14L70 1L84 14Z"
        fill={ART.conicalHat}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M75 22L96 52" stroke={ART.ink} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M30 40c-4-3 0-8 6-8s10 5 6 8"
        fill={ART.porcelain}
        stroke={ART.ink}
        strokeWidth="1.6"
      />
      <path
        d="M32 30c-2-3 2-4 0-7M38 30c-2-3 2-4 0-7"
        fill="none"
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
