import { cn } from '@client/lib/utils';
import { ART } from './palette';

interface BatTrongProps {
  className?: string;
}

/** Bát men lam trống, đôi đũa gác ngang miệng bát (trạng thái trống của DonCuaToi). Trang trí. */
export function BatTrong({ className }: BatTrongProps) {
  return (
    <svg
      viewBox="0 0 80 64"
      fill="none"
      stroke={ART.ink}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('block', className)}
    >
      <ellipse cx="40" cy="61" rx="24" ry="3" fill="rgba(35,32,28,0.15)" stroke="none" />
      <path d="M8 30h64c-2 16-14 26-32 26S10 46 8 30Z" fill={ART.porcelain} />
      <path d="M10.5 35h59" stroke={ART.menLam} strokeWidth="2.6" />
      <path d="M17 43q3.5-4 7 0t7 0t7 0t7 0t7 0t7 0" stroke={ART.menLam} strokeWidth="1.8" />
      <path d="M31 56h18l-2 5H33Z" fill={ART.porcelain} />
      <path d="M20 22l40 4M22 16l40 4" stroke={ART.chopstick} strokeWidth="2.6" />
    </svg>
  );
}
