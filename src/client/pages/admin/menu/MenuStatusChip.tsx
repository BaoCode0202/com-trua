import type { MenuPhase } from '@client/lib/admin/menu-phase';
import { menuStatusLabel } from '@client/lib/admin/menu-view';
import { cn } from '@client/lib/utils';

interface MenuStatusChipProps {
  phase: MenuPhase;
  closesAt: string | null;
  now: Date;
}

// Màu theo mockup AdminMenu: nháp giấy sẫm, đang mở xanh núi nhạt, đã chốt nền mực. "Chưa có menu"
// (mockup chưa vẽ) dùng vàng lúa: việc cần làm.
const PHASE_CLASS: Readonly<Record<MenuPhase, string>> = {
  none: 'bg-lua-bg text-lua-ink',
  draft: 'bg-paper-deep text-ink-soft',
  open: 'bg-nui-bg text-nui-dark',
  closed: 'bg-ink text-paper-raised',
};

/** Chip trạng thái cạnh tiêu đề "Menu thứ Hai 30/11". */
export function MenuStatusChip({ phase, closesAt, now }: MenuStatusChipProps) {
  return (
    <span
      className={cn(
        'rounded-full border-2 border-ink px-3 py-1 text-[13.5px] leading-snug font-extrabold tabular-nums',
        PHASE_CLASS[phase],
      )}
    >
      {menuStatusLabel(phase, closesAt, now)}
    </span>
  );
}
