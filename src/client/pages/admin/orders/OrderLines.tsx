import { useId, useState } from 'react';
import type { BoardLine } from '@client/lib/admin/orders-board';
import { swapOrigin } from '@client/lib/orders/order-line';
import { cn } from '@client/lib/utils';

interface SwapChipProps {
  /** "từ Cá kho riềng · Quán báo hết món". */
  detail: string;
}

/**
 * Nhãn "Đã đổi" của một dòng (Phase 11). Chi tiết "từ Cá kho riềng · Quán báo hết món" hiện ngay
 * sau nhãn (không bị khung cuộn của bảng cắt) khi di chuột, khi focus bằng bàn phím và khi chạm;
 * Esc ẩn đi. Trình đọc màn hình nghe chi tiết qua aria-describedby.
 */
function SwapChip({ detail }: SwapChipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const detailId = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-describedby={detailId}
        onPointerEnter={(event) => event.pointerType === 'mouse' && setIsOpen(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setIsOpen(false)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onClick={() => setIsOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isOpen) {
            event.stopPropagation();
            setIsOpen(false);
          }
        }}
        // Vùng bấm cao 44px, vòng focus vẽ quanh nhãn bên trong cho gọn.
        className="group -my-2 inline-flex min-h-11 cursor-pointer items-center focus-visible:outline-none"
      >
        <span className="rounded-full border-2 border-ink bg-lua-bg px-2 py-px text-[12px] leading-snug font-extrabold whitespace-nowrap text-lua-ink group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring">
          Đã đổi
        </span>
      </button>
      <span
        id={detailId}
        className={cn('text-[13px] font-semibold text-lua-ink', isOpen ? 'inline' : 'hidden')}
      >
        {detail}
      </span>
    </>
  );
}

interface OrderLinesProps {
  lines: readonly BoardLine[];
  className?: string;
}

/** Các món của đơn ở tab Phát cơm: "Gà rang gừng ×2", dòng đã đổi có nhãn "Đã đổi". */
export function OrderLines({ lines, className }: OrderLinesProps) {
  return (
    <ul className={cn('m-0 flex list-none flex-col gap-0.5 p-0', className)}>
      {lines.map((line) => {
        const origin = swapOrigin(line);
        return (
          <li key={line.id} className="flex flex-wrap items-center gap-x-2">
            <span className="whitespace-nowrap">
              {line.dishName} ×{line.qty}
            </span>
            {origin && <SwapChip detail={origin} />}
          </li>
        );
      })}
    </ul>
  );
}
