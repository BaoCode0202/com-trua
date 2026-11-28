import type { ReactNode } from 'react';
import { cn } from '@client/lib/utils';

interface KhungTranhProps {
  /** Class cho khung ngoài: kích thước, góc xoay, bo góc nếu khác mặc định. */
  className?: string;
  /** Class cho viền son bên trong. */
  innerClassName?: string;
  children: ReactNode;
}

/**
 * Khung tranh mộc bản: giấy nổi, viền mực 3px, bóng đổ khối, bên trong viền son mảnh.
 * Dùng cho tranh Tràng An, tranh thuyền cơm và ô bát cơm ở màn chờ.
 */
export function KhungTranh({ className, innerClassName, children }: KhungTranhProps) {
  return (
    <div
      className={cn(
        'rounded-6xl border-[3px] border-ink bg-paper-raised p-2.5 shadow-3xl',
        className,
      )}
    >
      <div
        className={cn(
          'relative overflow-hidden rounded-[15px] border-2 border-son leading-none',
          innerClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
