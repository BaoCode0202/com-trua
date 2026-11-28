import { cn } from '@client/lib/utils';
import { ART, BOWL_TOPPINGS } from './palette';

interface BatMenLamProps {
  /** Màu thức ăn trên bát, lấy từ `BOWL_TOPPINGS`. */
  topping?: string;
  /** Bát bốc khói (màn chờ, lúc đang tạo mã QR). */
  steaming?: boolean;
  /** `plain`: bát trơn không thức ăn, không đũa (khung QR đang tải). */
  detail?: 'full' | 'plain';
  /** Có nhãn thì SVG mang nghĩa (`role="img"`); không có thì chỉ để trang trí. */
  label?: string;
  className?: string;
}

// Khói vẽ phía trên miệng bát nên khung nhìn của bản bốc khói cao thêm 14 đơn vị (như TaiTrang).
const VIEW_BOX = { still: '0 0 80 64', steaming: '0 -14 80 80' } as const;
const STEAM_WISPS = [
  { d: 'M32 8c-3-4 3-6 0-10', delayClass: '' },
  { d: 'M40 6c-3-4 3-6 0-10', delayClass: '[animation-delay:0.5s]' },
  { d: 'M48 8c-3-4 3-6 0-10', delayClass: '[animation-delay:1s]' },
] as const;

function Steam() {
  return (
    <>
      {STEAM_WISPS.map((wisp) => (
        <path
          key={wisp.d}
          d={wisp.d}
          strokeWidth="1.8"
          className={cn('animate-steam transform-fill', wisp.delayClass)}
        />
      ))}
    </>
  );
}

interface BowlFillingProps {
  topping: string;
}

function BowlFilling({ topping }: BowlFillingProps) {
  return (
    <>
      <path d="M29 24c4-5 18-5 22 0-4 6-18 6-22 0Z" fill={topping} strokeWidth="1.6" />
      <path d="M45 19.5c2-2 4-2 5 0" stroke={ART.herb} strokeWidth="2" />
      <path d="M22 27l1.8.8M57 27l1.8-.8M38 16.5l1.5.6" strokeWidth="1.4" />
    </>
  );
}

/** Bát cơm men lam (SVG trong thẻ món của NinhBinh, bản bốc khói của TaiTrang). */
export function BatMenLam({
  topping = BOWL_TOPPINGS[2],
  steaming = false,
  detail = 'full',
  label,
  className,
}: BatMenLamProps) {
  const isFull = detail === 'full';
  const accessibility = label
    ? ({ role: 'img', 'aria-label': label } as const)
    : ({ 'aria-hidden': true } as const);

  return (
    <svg
      viewBox={steaming ? VIEW_BOX.steaming : VIEW_BOX.still}
      fill="none"
      stroke={ART.ink}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('block', className)}
      {...accessibility}
    >
      {steaming && <Steam />}
      {isFull && <ellipse cx="40" cy="61" rx="24" ry="3" fill="rgba(35,32,28,0.2)" stroke="none" />}
      <path d="M15 30C17 19 28 13 40 13s23 6 25 17Z" fill={ART.porcelain} />
      {isFull && <BowlFilling topping={topping} />}
      <path d="M8 30h64c-2 16-14 26-32 26S10 46 8 30Z" fill={ART.porcelain} />
      <path d="M10.5 35h59" stroke={ART.menLam} strokeWidth="2.6" />
      {isFull && (
        <>
          <path d="M17 43q3.5-4 7 0t7 0t7 0t7 0t7 0t7 0" stroke={ART.menLam} strokeWidth="1.8" />
          <path d="M31 56h18l-2 5H33Z" fill={ART.porcelain} />
          <path d="M49 3l27 21M55 1l23 18" stroke={ART.chopstick} strokeWidth="2.6" />
        </>
      )}
    </svg>
  );
}
