import { ART } from '@client/components/brand/palette';
import { cn } from '@client/lib/utils';

interface TrangAnStripProps {
  className?: string;
}

/** Dải tranh Tràng An 390×92 dưới lời chào ở mobile (NinhBinhMobile), thay cho khung tranh lớn. */
export function TrangAnStrip({ className }: TrangAnStripProps) {
  return (
    <svg
      viewBox="0 0 390 92"
      preserveAspectRatio="xMidYMax slice"
      role="img"
      aria-label="Minh họa Tràng An: núi đá vôi, ruộng lúa và thuyền nan"
      className={cn('mt-2.5 block h-[92px] w-full', className)}
    >
      <circle cx="326" cy="26" r="14" fill={ART.sun} stroke={ART.ink} strokeWidth="1.8" />
      <path
        d="M0 62C14 22 34 18 48 52C62 12 88 8 102 48C118 26 136 22 150 54C168 14 194 10 210 50C226 30 244 28 258 56C274 18 300 14 314 52C330 30 350 28 364 54C374 40 384 38 390 46V92H0Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M0 74C20 42 40 40 58 66C76 34 102 32 120 66C138 48 156 46 172 70C192 40 220 38 238 68C256 50 276 48 292 72C310 44 336 42 354 68C368 56 380 54 390 62V92H0Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M0 72H390V80H0Z" fill={ART.paddy} />
      <rect x="0" y="80" width="390" height="12" fill={ART.water} />
      <path d="M0 80H390" stroke={ART.ink} strokeWidth="1.6" />
      <path
        d="M170 84C186 91 220 91 236 84L232 89C220 94 188 94 176 89Z"
        fill={ART.boat}
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M203 84L201 72H211L212 84Z"
        fill={ART.rower}
        stroke={ART.ink}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M195 72L206 62L217 72Z"
        fill={ART.conicalHat}
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M90 30q5-6 10 0q5-6 10 0M250 22q4-5 8 0q4-5 8 0"
        fill="none"
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
