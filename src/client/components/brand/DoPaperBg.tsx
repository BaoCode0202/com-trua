import { useId } from 'react';
import { cn } from '@client/lib/utils';
import { ART } from './palette';

interface DoPaperBgProps {
  className?: string;
}

/**
 * Nền giấy dó (pattern `doPaper` trong NinhBinh). Đặt làm con đầu tiên của một khối `relative`;
 * nội dung phía sau cần `relative` để nổi lên trên.
 */
export function DoPaperBg({ className }: DoPaperBgProps) {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
    >
      <defs>
        <pattern id={patternId} width="140" height="140" patternUnits="userSpaceOnUse">
          <rect width="140" height="140" fill={ART.paper} />
          <path
            d="M12 20l14 3M60 8l9 6M100 30l16-2M30 70l12 5M80 64l-10 8M118 84l12 4M18 112l15-3M66 120l10 6M104 126l-12 3"
            stroke={ART.paperFibre}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <circle cx="45" cy="44" r="1.2" fill={ART.paperSpeck} />
          <circle cx="96" cy="100" r="1" fill={ART.paperSpeck} />
          <circle cx="128" cy="52" r="1.1" fill={ART.paperSpeck} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
