import { cn } from '@client/lib/utils';

interface LuaProgressProps {
  /** Chiều rộng của thanh. */
  className?: string;
}

/**
 * Thanh tiến trình sọc lúa chạy qua lại ở màn chờ (TaiTrang). Không biết trước bao lâu thì xong
 * nên chỉ để trang trí; dòng chữ bên trên mới là trạng thái được đọc lên.
 */
export function LuaProgress({ className }: LuaProgressProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'h-3.5 w-[300px] max-w-full overflow-hidden rounded-full border-[2.5px] border-ink bg-paper-raised shadow-md',
        className,
      )}
    >
      <span className="block h-full w-2/5 animate-slide lua-stripes" />
    </div>
  );
}
