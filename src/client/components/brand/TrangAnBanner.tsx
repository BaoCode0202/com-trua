import { cn } from '@client/lib/utils';
import { ART } from './palette';

interface TrangAnBannerProps {
  className?: string;
}

const BOB_CLASS = 'animate-bob origin-center transform-fill';

/** Bản 480×150 của modal đăng nhập desktop (DangNhap). */
function WideBanner() {
  return (
    <svg
      viewBox="0 0 480 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="hidden h-[150px] w-full @md:block"
    >
      <rect width="480" height="150" fill={ART.sky} />
      <circle cx="392" cy="44" r="24" fill={ART.sun} stroke={ART.ink} strokeWidth="2" />
      <path
        d="M48 46c7-12 24-13 29-2c6-8 20-5 19 5c-1 9-11 9-15 3"
        fill={ART.paperRaised}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M0 112C18 46 44 40 60 92C76 30 108 26 124 88C140 54 162 50 178 94C196 36 226 30 244 90C262 58 284 54 300 96C318 42 350 38 368 92C384 62 410 58 426 96C442 66 466 62 480 90V132H0Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M0 128C24 82 50 78 72 116C94 72 130 68 150 116C172 90 196 86 214 120C236 76 270 72 292 118C314 92 338 88 356 122C378 84 414 80 436 118C452 100 468 96 480 108V140H0Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="0" y="132" width="480" height="18" fill={ART.water} />
      <path d="M0 132H480" stroke={ART.ink} strokeWidth="1.6" />
      <g className={BOB_CLASS}>
        <path
          d="M196 134C214 144 262 144 280 134L274 142C260 149 216 149 202 142Z"
          fill={ART.boat}
          stroke={ART.ink}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M243 134L240 118H251L253 134Z"
          fill={ART.rower}
          stroke={ART.ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M234 118L246 106L258 118Z"
          fill={ART.conicalHat}
          stroke={ART.ink}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M251 122L270 148" stroke={ART.ink} strokeWidth="2" strokeLinecap="round" />
      </g>
      <path
        d="M130 62q6-7 12 0q6-7 12 0M300 52q5-6 10 0q5-6 10 0"
        fill="none"
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Bản 390×110 của sheet đăng nhập mobile (DangNhapMobile). */
function NarrowBanner() {
  return (
    <svg
      viewBox="0 0 390 110"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className="block h-[110px] w-full [--bob-lift:-2px] @md:hidden"
    >
      <circle cx="320" cy="36" r="18" fill={ART.sun} stroke={ART.ink} strokeWidth="1.8" />
      <path
        d="M0 82C14 34 34 30 46 68C58 22 84 18 96 64C110 40 126 36 138 70C152 26 176 22 190 66C204 44 220 40 232 72C246 30 272 26 286 68C298 46 318 42 330 72C344 50 364 46 390 66V98H0Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M0 96C20 62 40 58 58 86C76 52 102 50 120 86C138 66 156 62 172 90C192 58 220 56 238 88C256 70 276 66 292 92C310 62 336 60 354 90C368 78 380 74 390 82V102H0Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect x="0" y="96" width="390" height="14" fill={ART.water} />
      <g className={BOB_CLASS}>
        <path
          d="M160 98C174 106 210 106 224 98L219 104C208 110 176 110 165 104Z"
          fill={ART.boat}
          stroke={ART.ink}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M195 98L193 86H202L203 98Z"
          fill={ART.rower}
          stroke={ART.ink}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M188 86L197 77L206 86Z"
          fill={ART.conicalHat}
          stroke={ART.ink}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/**
 * Tranh Tràng An nhỏ có thuyền nan nhấp nhô ở đầu hộp đăng nhập. Chỉ để trang trí.
 * Chọn bản rộng hay hẹp theo bề rộng khối `@container` bao ngoài.
 */
export function TrangAnBanner({ className }: TrangAnBannerProps) {
  return (
    <div className={cn('bg-sky leading-none', className)}>
      <WideBanner />
      <NarrowBanner />
    </div>
  );
}
