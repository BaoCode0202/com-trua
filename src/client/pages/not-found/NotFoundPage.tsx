import { Link } from 'react-router';
import { BatTrong } from '@client/components/brand/BatTrong';
import { PageShell } from '@client/components/layout/PageShell';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Icon } from '@client/components/ui/icon';
import { useDocumentTitle } from '@client/hooks/useDocumentTitle';
import { useSession } from '@client/hooks/useSession';
import { HOME_PATH } from '@client/lib/login-intent';
import { MY_ORDERS_PATH } from '@client/lib/orders/order-paths';
import { NOT_FOUND_DOCUMENT_TITLE, NOT_FOUND_HINT, NOT_FOUND_TITLE } from './not-found-copy';

/** Trang 404 cho mọi đường dẫn lạ ngoài khu admin (tải riêng, không nặng thêm trang chủ). */
export function NotFoundPage() {
  useDocumentTitle(NOT_FOUND_DOCUMENT_TITLE);
  const { status } = useSession();

  return (
    <PageShell>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
        <section
          aria-labelledby="not-found-title"
          className="flex w-full max-w-[560px] flex-col items-center gap-3 rounded-5xl border-[2.5px] border-ink bg-paper-raised px-5 py-8 text-center shadow-xl sm:rounded-6xl sm:px-10 sm:py-10 sm:shadow-2xl"
        >
          <BatTrong className="h-24 w-[120px] sm:h-28 sm:w-[140px]" />
          <span className="-rotate-2 font-hand text-[22px] leading-none text-son sm:text-[26px]">
            Lạc mâm rồi…
          </span>
          <h1
            id="not-found-title"
            className="m-0 font-display text-[28px] leading-[1.1] font-extrabold text-balance sm:text-[38px]"
          >
            {NOT_FOUND_TITLE}
          </h1>
          <p className="m-0 max-w-[420px] text-ink-soft">{NOT_FOUND_HINT}</p>
          <div className="flex w-full flex-col items-stretch gap-2.5 pt-2 sm:w-auto sm:flex-row sm:items-center">
            <Link to={HOME_PATH} className={buttonVariants({ variant: 'primary', size: 'md' })}>
              Về mâm hôm nay
              <Icon name="arrowRight" strokeWidth={2.6} className="size-[18px]" />
            </Link>
            {status === 'signed-in' && (
              <Link
                to={MY_ORDERS_PATH}
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                Đơn của tôi
              </Link>
            )}
          </div>
        </section>
      </main>
    </PageShell>
  );
}
