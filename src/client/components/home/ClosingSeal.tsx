import { Seal } from '@client/components/brand/Seal';
import { formatRemaining } from '@client/lib/countdown';
import type { HomePhase } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import { spokenRemaining } from './home-copy';

interface ClosingSealProps {
  /** null khi menu đang tải: hiện ô "đếm giờ…" (TrangThaiTai). */
  phase: HomePhase | null;
  closesAt: string | null;
  now: Date;
}

const LABEL_CLASS =
  'text-[10.5px] font-extrabold tracking-[0.18em] uppercase sm:text-[11.5px] sm:tracking-[0.2em]';
const SEAL_SIZE_CLASS =
  'flex-none rounded-md px-3.5 pt-2 pb-1.5 whitespace-nowrap [--seal-drop:3px_3px_0_var(--color-ink)] [--seal-gap:4px] sm:rounded-lg sm:px-5 sm:pt-3 sm:pb-2.5 sm:[--seal-drop:4px_4px_0_var(--color-ink)] sm:[--seal-gap:5px]';

/** Dấu triện cạnh lời chào khi mâm chưa mở/đã chốt/quán nghỉ: dòng nhỏ, chữ lớn, chữ viết tay. */
function StatusSeal({ tone, top, main, hand }: StatusSealProps) {
  return (
    <Seal tone={tone} className={SEAL_SIZE_CLASS}>
      {top && <span className={cn(LABEL_CLASS, 'hidden sm:block')}>{top}</span>}
      <span className="font-display text-xl leading-[1.1] font-extrabold sm:text-[34px] sm:leading-[1.15]">
        {main}
      </span>
      <span className="font-hand text-base sm:text-[19px]">{hand}</span>
    </Seal>
  );
}

interface StatusSealProps {
  tone: 'son' | 'nui';
  top?: string;
  main: string;
  hand: string;
}

/**
 * Dấu triện "Chốt mâm sau 01:24" (NinhBinh, NinhBinhMobile): đếm ngược khi mâm đang mở, đổi thành
 * "Đã chốt mâm · hẹn mai nhé!" khi chốt. Đồng hồ được đọc thành lời cho trình đọc màn hình.
 */
export function ClosingSeal({ phase, closesAt, now }: ClosingSealProps) {
  if (phase === null) {
    return (
      <span className="flex h-[72px] w-[118px] flex-none items-center justify-center rounded-lg border-[2.5px] border-dashed border-line-dash font-hand text-[17px] text-ink-muted sm:h-[84px] sm:w-[130px]">
        đếm giờ…
      </span>
    );
  }
  if (phase === 'open' && closesAt) {
    const clock = formatRemaining(closesAt, now);
    return (
      <Seal className={SEAL_SIZE_CLASS}>
        <span className="sr-only">Còn {spokenRemaining(clock)} nữa là chốt mâm</span>
        <span aria-hidden="true" className={LABEL_CLASS}>
          Chốt mâm sau
        </span>
        <span
          aria-hidden="true"
          className="font-display text-[32px] leading-[1.05] font-extrabold tabular-nums sm:text-5xl sm:leading-[1.05]"
        >
          {clock}
        </span>
        <span aria-hidden="true" className="hidden text-[13px] font-bold sm:block">
          giờ · phút
        </span>
      </Seal>
    );
  }
  if (phase === 'closed') {
    return <StatusSeal tone="son" top="Hôm nay" main="Đã chốt mâm" hand="hẹn mai nhé!" />;
  }
  if (phase === 'shop-closed') {
    return <StatusSeal tone="son" top="Hôm nay" main="Quán nghỉ" hand="hẹn hôm khác nhé!" />;
  }
  return <StatusSeal tone="nui" top="Hôm nay" main="Chưa có mâm" hand="chờ chút nhé!" />;
}
