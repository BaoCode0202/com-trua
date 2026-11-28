import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonVariants } from '@client/components/ui/button-variants';
import { IconBadge } from '@client/components/ui/icon-badge';
import { Skeleton } from '@client/components/ui/skeleton';
import { HOME_PATH } from '@client/lib/login-intent';
import { cn } from '@client/lib/utils';

// Trạng thái thay thế chung của trang thanh toán và trang thành công.

interface OrderNoticeProps {
  title: string;
  children: ReactNode;
}

/** Thẻ thay cho nội dung đơn khi không tải được hoặc không thấy đơn, kèm nút về trang chủ. */
export function OrderNotice({ title, children }: OrderNoticeProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-6xl border-[2.5px] border-ink bg-paper-raised p-6 shadow-2xl">
      <IconBadge icon="bowlSad" tone="lua-bg" size="md" />
      <h1 className="m-0 font-display text-[28px] leading-tight font-extrabold">{title}</h1>
      {children}
      <Link to={HOME_PATH} className={buttonVariants({ variant: 'outline', size: 'md' })}>
        Về mâm hôm nay
      </Link>
    </div>
  );
}

interface OrderSkeletonProps {
  className?: string;
}

export function OrderSkeleton({ className }: OrderSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'flex flex-col gap-4 rounded-6xl border-[2.5px] border-ink bg-paper-raised p-6 shadow-2xl',
        className,
      )}
    >
      <span className="sr-only">Đang mở đơn của bạn…</span>
      <Skeleton tone="raised" className="h-8 w-48" />
      <Skeleton tone="raised" className="h-4 w-full" />
      <Skeleton tone="raised" className="h-4 w-4/5" />
      <Skeleton tone="raised" className="mt-2 h-10 w-40" />
    </div>
  );
}
