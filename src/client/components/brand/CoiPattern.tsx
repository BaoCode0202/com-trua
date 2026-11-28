import { useId } from 'react';
import { cn } from '@client/lib/utils';
import { ART } from './palette';

/** `faded`: dải màu nhạt, dùng cho ô ảnh món đang tải (TrangThaiTai). */
export type CoiVariant = 'red' | 'green' | 'blue' | 'faded';

/** Cỡ ô hoa văn: `md` 32×48 (desktop), `sm` 24×36 (thẻ món mobile). */
type CoiSize = 'sm' | 'md';

interface CoiPatternProps {
  variant?: CoiVariant;
  size?: CoiSize;
  className?: string;
}

const BAND_COLOR: Readonly<Record<CoiVariant, string>> = {
  red: ART.son,
  green: ART.nui,
  blue: ART.menLam,
  faded: ART.coiFaded,
};

// Mockup mobile vẽ lại ô 24×36, đúng bằng ô 32×48 thu nhỏ 0.75.
const PATTERN_SCALE: Readonly<Record<CoiSize, number>> = { sm: 0.75, md: 1 };

const WEAVE_PATH =
  'M1 4h14M1 9h14M1 14h14M20 1v14M25 1v14M30 1v14M4 19v14M9 19v14M14 19v14M17 22h14M17 27h14M17 32h14';

/**
 * Chiếu cói Kim Sơn (pattern `coiRed/Green/Blue` trong NinhBinh), nền ô ảnh món.
 * Mặc định phủ kín khối `relative` chứa nó.
 */
export function CoiPattern({ variant = 'red', size = 'md', className }: CoiPatternProps) {
  const patternId = useId();

  return (
    <svg aria-hidden="true" className={cn('absolute inset-0 size-full', className)}>
      <defs>
        <pattern
          id={patternId}
          width="32"
          height="48"
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${PATTERN_SCALE[size]})`}
        >
          <rect width="32" height="48" fill={ART.coi} />
          <path d={WEAVE_PATH} stroke={ART.coiLine} strokeWidth="2" strokeLinecap="round" />
          <rect y="38" width="32" height="6" fill={BAND_COLOR[variant]} />
          <path d="M0 41h32" stroke={ART.coi} strokeWidth="1" strokeDasharray="3 3" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
