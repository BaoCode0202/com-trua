import type { ComponentProps } from 'react';
import { cn } from '@client/lib/utils';

// Bảng cho các trang admin: khung viền mực, hàng tiêu đề nền giấy sẫm, kẻ ngang nét đứt.

interface TableProps extends ComponentProps<'table'> {
  /**
   * Tên của khung bảng cho trình đọc màn hình, VD "Món trong menu". Khung cuộn ngang được khi bảng
   * rộng hơn màn hình, nên nó nhận focus để người dùng bàn phím cuộn được bằng phím mũi tên.
   */
  label: string;
  /**
   * `framed` (mặc định): bảng tự có khung viền mực, bóng đổ. `bare`: không khung, dùng khi bảng
   * nằm sẵn trong một thẻ có viền (bảng "Món trong menu" của AdminMenu).
   */
  variant?: 'framed' | 'bare';
}

const VARIANT_CLASS = {
  framed: 'rounded-3xl border-2 border-ink bg-paper-raised shadow-md',
  // Thẻ bọc ngoài thường cắt phần tràn: vẽ vòng focus vào trong để không bị cắt mất.
  bare: 'focus-visible:-outline-offset-4',
} as const;

function Table({ className, label, variant = 'framed', ...props }: TableProps) {
  return (
    // `relative`: phần tử định vị tuyệt đối bên trong (chữ sr-only, ô input ẩn của Switch) phải nằm
    // trong khung cuộn, nếu không chúng làm cả trang cuộn ngang.
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        'relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        VARIANT_CLASS[variant],
      )}
    >
      <table className={cn('w-full border-collapse text-left text-[15px]', className)} {...props} />
    </div>
  );
}

function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return (
    <thead
      className={cn('border-b-2 border-ink bg-paper-deep text-[13px] uppercase', className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody className={cn('[&_tr:last-child]:border-b-0', className)} {...props} />;
}

function TableFooter({ className, ...props }: ComponentProps<'tfoot'>) {
  return (
    <tfoot
      className={cn('border-t-2 border-ink bg-paper font-bold [&_tr]:border-b-0', className)}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr className={cn('border-b-2 border-dashed border-line-dash', className)} {...props} />;
}

function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      className={cn(
        'h-11 px-3.5 text-left align-middle font-extrabold tracking-[0.08em] whitespace-nowrap text-ink-soft',
        className,
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('h-12 px-3.5 py-2 align-middle text-ink', className)} {...props} />;
}

function TableCaption({ className, ...props }: ComponentProps<'caption'>) {
  return (
    <caption
      className={cn('caption-bottom px-3.5 py-2 text-left text-sm text-ink-muted', className)}
      {...props}
    />
  );
}

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow };
