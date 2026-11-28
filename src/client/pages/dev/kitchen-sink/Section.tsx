import type { ReactNode } from 'react';
import { cn } from '@client/lib/utils';

interface KitchenSectionProps {
  id: string;
  title: string;
  /** File mockup để so sánh, VD "ThongBao.dc.html". */
  reference?: string;
  children: ReactNode;
}

/** Một mục lớn của trang kitchen-sink, tiêu đề cỡ H2 như trong mockup ThongBao. */
export function KitchenSection({ id, title, reference, children }: KitchenSectionProps) {
  const headingId = `${id}-heading`;

  return (
    <section aria-labelledby={headingId} id={id} className="flex scroll-mt-6 flex-col gap-[18px]">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id={headingId} className="m-0 font-display text-[28px] leading-tight font-extrabold">
          {title}
        </h2>
        {reference && <span className="text-[13px] text-ink-muted">So với {reference}</span>}
      </div>
      {children}
    </section>
  );
}

interface SpecimenProps {
  /** Nhãn viết tay phía trên mẫu, như các nhãn trong mockup. */
  label: string;
  className?: string;
  children: ReactNode;
}

/** Một mẫu có nhãn viết tay xanh núi. */
export function Specimen({ label, className, children }: SpecimenProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <span className="font-hand text-[21px] leading-tight text-nui">{label}</span>
      {children}
    </div>
  );
}

interface DarkFrameProps {
  className?: string;
  children: ReactNode;
}

/** Khung nền mờ để đặt bản xem trước của hộp thoại, như trong mockup ThongBao. */
export function DarkFrame({ className, children }: DarkFrameProps) {
  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-5xl border-2 border-ink bg-ink/62 p-4',
        className,
      )}
    >
      {children}
    </div>
  );
}
