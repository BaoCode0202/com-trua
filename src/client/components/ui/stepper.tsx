import { stepQuantity } from '@client/lib/quantity';
import { cn } from '@client/lib/utils';
import { Icon } from './icon';

interface StepperProps {
  value: number;
  onChange: (nextValue: number) => void;
  /** Tên món, dùng cho nhãn của hai nút ("Bớt một suất Gà rang gừng"). */
  itemName: string;
  min?: number;
  max?: number;
  className?: string;
}

const DEFAULT_MIN = 0;
const DEFAULT_MAX = 99;
const STEP_BUTTON_CLASS =
  'flex size-11 cursor-pointer items-center justify-center rounded-full transition-transform duration-100 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40';

/** Bộ cộng trừ số suất (thẻ món và "Mâm của bạn" trong NinhBinh). Giới hạn thật vẫn do DB quyết. */
export function Stepper({
  value,
  onChange,
  itemName,
  min = DEFAULT_MIN,
  max = DEFAULT_MAX,
  className,
}: StepperProps) {
  return (
    <div
      role="group"
      aria-label={`Số suất ${itemName}`}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-paper-raised p-0.5 shadow-sm',
        className,
      )}
    >
      <button
        type="button"
        aria-label={`Bớt một suất ${itemName}`}
        disabled={value <= min}
        onClick={() => onChange(stepQuantity(value, -1, min, max))}
        className={cn(STEP_BUTTON_CLASS, 'bg-paper-deep text-ink')}
      >
        <Icon name="minus" strokeWidth={2.6} className="size-[18px]" />
      </button>
      <output
        aria-live="polite"
        className="min-w-[26px] text-center font-hand text-2xl leading-none"
      >
        {value}
      </output>
      <button
        type="button"
        aria-label={`Thêm một suất ${itemName}`}
        disabled={value >= max}
        onClick={() => onChange(stepQuantity(value, 1, min, max))}
        className={cn(STEP_BUTTON_CLASS, 'bg-son text-paper-raised')}
      >
        <Icon name="plus" strokeWidth={2.6} className="size-[18px]" />
      </button>
    </div>
  );
}
