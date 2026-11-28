import { cn } from '@client/lib/utils';
import { KhungTranh } from './KhungTranh';
import { ART, BOWL_TOPPINGS } from './palette';

interface ThuyenComProps {
  className?: string;
}

const PAINTING_LABEL = 'Minh họa: thuyền nan chở bát cơm nóng hổi trên sông giữa núi đá vôi';

function River() {
  return (
    <>
      <rect width="520" height="340" fill={ART.sky} />
      <circle cx="92" cy="70" r="32" fill={ART.sun} stroke={ART.ink} strokeWidth="2.2" />
      <path
        d="M370 66c8-14 28-15 34-2c7-9 23-6 22 6c-1 10-13 11-17 4"
        fill={ART.paperRaised}
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M0 214C20 118 52 110 72 190C88 92 124 84 146 182C166 126 194 118 214 190C236 98 274 92 296 184C316 136 344 130 364 194C386 108 424 98 446 184C466 144 500 136 520 194V250H0Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M0 238C30 160 62 156 88 226C110 150 152 146 178 230C204 182 232 178 254 236C278 156 322 150 348 234C372 192 402 188 424 240C448 170 492 166 520 236V262H0Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="0" y="256" width="520" height="84" fill={ART.water} />
      <path d="M0 256H520" stroke={ART.ink} strokeWidth="1.8" />
      <path
        d="M40 300q10-6 20 0t20 0M420 296q10-6 20 0t20 0M70 326q10-6 20 0t20 0M440 324q10-6 20 0t20 0"
        fill="none"
        stroke={ART.paperRaised}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M120 112q7-8 14 0q7-8 14 0M300 96q6-7 12 0q6-7 12 0"
        fill="none"
        stroke={ART.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

function RiceBowl() {
  return (
    <>
      <path
        d="M226 168c-7-9 7-13 0-22M246 162c-7-9 7-13 0-22M266 168c-7-9 7-13 0-22"
        fill="none"
        stroke={ART.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M292 150c-3-5 3-9 6-5c3-4 9 0 6 5l-6 6ZM196 146c-2-4 2-7 5-4c3-3 7 0 5 4l-5 5Z"
        fill={ART.son}
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M200 212c3-20 22-32 46-32s43 12 46 32Z"
        fill={ART.porcelain}
        stroke={ART.ink}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M226 200c9-10 31-10 40 0-9 11-31 11-40 0Z"
        fill={BOWL_TOPPINGS[2]}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M190 212h112c-3 30-25 46-56 46s-53-16-56-46Z"
        fill={ART.porcelain}
        stroke={ART.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M194 222h104" stroke={ART.menLam} strokeWidth="3.4" />
      <path
        d="M206 236q5-5 10 0t10 0t10 0t10 0t10 0t10 0t10 0"
        fill="none"
        stroke={ART.menLam}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  );
}

function BoatAndRower() {
  return (
    <>
      <path
        d="M150 262C196 288 316 288 362 262L348 280C316 298 196 298 164 280Z"
        fill={ART.boat}
        stroke={ART.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M392 268L388 240H404L406 268Z"
        fill={ART.rower}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="396" cy="234" r="6" fill={ART.skin} stroke={ART.ink} strokeWidth="1.6" />
      <path
        d="M378 234L396 214L414 234Z"
        fill={ART.conicalHat}
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M404 246L432 300" stroke={ART.ink} strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
}

/** Tranh thuyền nan chở bát cơm trong khung (trang thành công, mockup ThanhCong). */
export function ThuyenCom({ className }: ThuyenComProps) {
  return (
    <figure className={cn('relative m-0', className)}>
      <KhungTranh className="rotate-[-1.2deg]">
        <svg
          viewBox="0 0 520 340"
          role="img"
          aria-label={PAINTING_LABEL}
          className="block h-auto w-full"
        >
          <River />
          <RiceBowl />
          <BoatAndRower />
        </svg>
      </KhungTranh>
    </figure>
  );
}
