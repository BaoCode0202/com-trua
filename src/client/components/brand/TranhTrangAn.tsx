import { cn } from '@client/lib/utils';
import { KhungTranh } from './KhungTranh';
import { ART } from './palette';
import { Seal } from './Seal';

interface TranhTrangAnProps {
  className?: string;
}

const PAINTING_LABEL =
  'Tranh minh họa Tràng An: núi đá vôi, ruộng lúa chín, cò trắng và thuyền nan trên sông';

function Landscape() {
  return (
    <>
      <rect width="520" height="380" fill={ART.sky} />
      <circle cx="408" cy="82" r="38" fill={ART.sun} stroke={ART.ink} strokeWidth="2.2" />
      <path
        d="M398 62c6-4 14-4 18 2"
        fill="none"
        stroke={ART.paperRaised}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M54 84c8-14 28-15 34-2c7-9 23-6 22 6c-1 10-13 11-17 4M238 52c7-11 22-12 27-2c6-7 18-4 17 5c-1 8-10 8-13 3"
        fill={ART.paperRaised}
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M0 236C18 128 50 118 70 204C86 96 122 86 142 196C162 136 190 126 210 204C232 104 270 98 292 196C312 146 340 140 360 206C382 116 420 106 442 196C462 156 498 146 520 206V270H0Z"
        fill={ART.nuiPale}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M0 266C28 176 60 170 86 244C106 156 150 150 176 244C200 196 228 190 250 250C274 166 320 160 346 250C370 206 400 200 422 254C446 180 490 176 520 250V296H0Z"
        fill={ART.nuiMid}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M0 286H520V314H0Z" fill={ART.paddy} stroke={ART.ink} strokeWidth="1.6" />
      <path d="M0 293H520M0 300H520M0 307H520" stroke={ART.paddyLine} strokeWidth="1.3" />
      <path
        d="M20 290l6-6 6 6M60 290l6-6 6 6M440 290l6-6 6 6M486 290l6-6 6 6"
        fill="none"
        stroke={ART.paddyShoot}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="0" y="314" width="520" height="66" fill={ART.water} />
      <path d="M0 314H520" stroke={ART.ink} strokeWidth="1.8" />
      <path
        d="M30 334q10-6 20 0t20 0M120 360q10-6 20 0t20 0M380 332q10-6 20 0t20 0M430 362q10-6 20 0t20 0"
        fill="none"
        stroke={ART.paperRaised}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  );
}

function BoatAndStorks() {
  return (
    <>
      <path
        d="M200 344C232 358 302 358 334 344L326 354C304 364 232 364 210 354Z"
        fill={ART.boat}
        stroke={ART.ink}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M265 344L261 320H277L279 344Z"
        fill={ART.rower}
        stroke={ART.ink}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="269" cy="315" r="5" fill={ART.skin} stroke={ART.ink} strokeWidth="1.4" />
      <path
        d="M254 314L269 297L284 314Z"
        fill={ART.conicalHat}
        stroke={ART.ink}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M277 324L304 364" stroke={ART.ink} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M232 346l-4 14M300 346l4 14" stroke={ART.ink} strokeWidth="1" opacity="0.35" />
      <path
        d="M120 128q8-9 16 0q8-9 16 0M168 150q6-7 12 0q6-7 12 0M318 120q7-8 14 0q7-8 14 0"
        fill="none"
        stroke={ART.ink}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/** Tranh Tràng An trong khung, kèm dấu triện "TRÀNG AN" (hero của NinhBinh). */
export function TranhTrangAn({ className }: TranhTrangAnProps) {
  return (
    <figure className={cn('relative m-0', className)}>
      <KhungTranh className="rotate-[1.5deg]">
        <svg
          viewBox="0 0 520 380"
          role="img"
          aria-label={PAINTING_LABEL}
          className="block h-auto w-full"
        >
          <Landscape />
          <BoatAndStorks />
        </svg>
      </KhungTranh>
      <Seal
        rotate={-7}
        shadow="md"
        className="absolute -right-2 -bottom-4 size-20 rounded-md font-display text-[17px] leading-none font-extrabold"
      >
        <span>TRÀNG</span>
        <span>AN</span>
      </Seal>
    </figure>
  );
}
