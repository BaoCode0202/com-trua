import { useEffect, useRef } from 'react';
import type { HomePhase, PublicMenu } from '@client/lib/menu/home-menu';
import { showToast } from '@client/lib/toast';
import { closingSoonMinutes } from './home-copy';

/**
 * Toast "Còn 15 phút là chốt mâm" (PLAN mục 15.9): mỗi menu chỉ nhắc một lần trong lúc trang đang
 * mở. Mở trang khi chỉ còn ít hơn 15 phút thì nhắc ngay với số phút thật.
 */
export function useClosingSoonToast(menu: PublicMenu | null, phase: HomePhase | null, now: Date) {
  const warnedMenuIds = useRef(new Set<number>());

  useEffect(() => {
    if (!menu || phase !== 'open' || warnedMenuIds.current.has(menu.id)) return;
    const minutes = closingSoonMinutes(menu.closesAt, now);
    if (minutes === null) return;
    warnedMenuIds.current.add(menu.id);
    showToast({
      kind: 'warning',
      icon: 'clock',
      title: `Còn ${minutes} phút là chốt mâm`,
      description: 'Chưa chọn món thì nhanh tay nhé!',
    });
  }, [menu, phase, now]);
}
