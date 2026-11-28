import { ART } from '@client/components/brand/palette';
import { cn } from '@client/lib/utils';

interface ThuyenComStripProps {
  className?: string;
}

/** Dải tranh 358×78 "thuyền nan chở bát cơm" của trang thành công ở mobile (ThanhCongMobile). */
export function ThuyenComStrip({ className }: ThuyenComStripProps) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border-2 border-ink leading-none shadow-md',
        className,
      )}
    >
      <svg
        viewBox="0 0 358 78"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Minh họa: thuyền nan chở bát cơm nóng trên sông"
        className="block h-[78px] w-full"
      >
        <rect width="358" height="78" fill={ART.sky} />
        <path
          d="M0 52C14 18 32 14 44 42C56 10 80 6 92 38C106 20 122 18 134 44C150 12 172 8 186 40C200 24 216 22 228 46C242 16 266 12 278 42C292 26 310 24 322 46C334 30 348 28 358 38V62H0Z"
          fill={ART.nuiPale}
          stroke={ART.ink}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <rect x="0" y="58" width="358" height="20" fill={ART.water} />
        <path d="M0 58H358" stroke={ART.ink} strokeWidth="1.4" />
        <path
          d="M150 34c-4-5 4-7 0-12M162 32c-4-5 4-7 0-12M174 34c-4-5 4-7 0-12"
          fill="none"
          stroke={ART.ink}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M142 46h40c-1 10-9 16-20 16s-19-6-20-16Z"
          fill={ART.porcelain}
          stroke={ART.ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M146 41c1-6 7-10 16-10s15 4 16 10Z"
          fill={ART.porcelain}
          stroke={ART.ink}
          strokeWidth="1.4"
        />
        <path d="M144 50h36" stroke={ART.menLam} strokeWidth="2" />
        <path
          d="M120 60C140 70 186 70 206 60L200 67C186 74 140 74 126 67Z"
          fill={ART.boat}
          stroke={ART.ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M216 61L214 49H222L223 61Z"
          fill={ART.rower}
          stroke={ART.ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M208 49L218 40L228 49Z"
          fill={ART.conicalHat}
          stroke={ART.ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
