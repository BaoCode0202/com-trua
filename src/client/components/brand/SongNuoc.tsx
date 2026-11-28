import { useId } from 'react';
import { cn } from '@client/lib/utils';
import { ART } from './palette';

/** `md`: ô 40×18 (desktop). `sm`: ô 32×14 (mobile). */
type WaveSize = 'sm' | 'md';

interface SongNuocProps {
  size?: WaveSize;
  /** Màu nền phía sau sóng: `paper` trên nền trang, `raised` trên thẻ và hộp thoại. */
  base?: 'paper' | 'raised';
  /** Lật ngược, dùng ngay dưới dải tiêu đề xanh của "Mâm của bạn". */
  flipped?: boolean;
  className?: string;
}

interface WaveShape {
  width: number;
  height: number;
  crest: string;
  foam: string;
  foamWidth: number;
  heightClass: string;
}

const WAVES: Readonly<Record<WaveSize, WaveShape>> = {
  md: {
    width: 40,
    height: 18,
    crest: 'M0 18C5 6 15 6 20 18C25 6 35 6 40 18Z',
    foam: 'M6 18C9 11 15 11 18 18M26 18C29 11 35 11 38 18',
    foamWidth: 1.6,
    heightClass: 'h-[18px]',
  },
  sm: {
    width: 32,
    height: 14,
    crest: 'M0 14C4 5 12 5 16 14C20 5 28 5 32 14Z',
    foam: 'M5 14C7 9 11 9 13 14M21 14C23 9 27 9 29 14',
    foamWidth: 1.4,
    heightClass: 'h-3.5',
  },
};

const BASE_COLOR = { paper: ART.paper, raised: ART.paperRaised } as const;

/** Dải sóng nước (pattern `songNuoc` trong NinhBinh), nằm dưới hero và dưới các dải tiêu đề. */
export function SongNuoc({
  size = 'md',
  base = 'paper',
  flipped = false,
  className,
}: SongNuocProps) {
  const patternId = useId();
  const wave = WAVES[size];

  return (
    <svg
      aria-hidden="true"
      className={cn('block w-full', wave.heightClass, flipped && '-scale-y-100', className)}
    >
      <defs>
        <pattern
          id={patternId}
          width={wave.width}
          height={wave.height}
          patternUnits="userSpaceOnUse"
        >
          <rect width={wave.width} height={wave.height} fill={BASE_COLOR[base]} />
          <path d={wave.crest} fill={ART.nui} />
          <path d={wave.foam} fill="none" stroke={ART.paperRaised} strokeWidth={wave.foamWidth} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
