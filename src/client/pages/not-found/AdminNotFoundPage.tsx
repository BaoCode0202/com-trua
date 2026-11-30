import { Link } from 'react-router';
import { ADMIN_CARD_CLASS, ADMIN_MAIN_CLASS } from '@client/components/admin/admin-classes';
import { AdminPageHeader, AdminPageTitle } from '@client/components/admin/AdminPageHeader';
import { BatTrong } from '@client/components/brand/BatTrong';
import { buttonVariants } from '@client/components/ui/button-variants';
import { useDocumentTitle } from '@client/hooks/useDocumentTitle';
import { ADMIN_MENU_PATH } from '@client/lib/admin/admin-paths';
import { cn } from '@client/lib/utils';
import { NOT_FOUND_HINT, NOT_FOUND_TITLE } from './not-found-copy';

/** 404 trong khu admin: vẫn trong khung admin (thanh điều hướng), nút về trang quản trị. */
export function AdminNotFoundPage() {
  useDocumentTitle('Không tìm thấy trang · Quản trị Cơm Trưa');

  return (
    <>
      <AdminPageHeader>
        <AdminPageTitle>Không tìm thấy trang</AdminPageTitle>
      </AdminPageHeader>
      <main className={ADMIN_MAIN_CLASS}>
        <section
          aria-labelledby="admin-not-found-title"
          className={cn(
            ADMIN_CARD_CLASS,
            'flex max-w-[560px] flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6',
          )}
        >
          <BatTrong className="h-20 w-[100px] flex-none" />
          <div className="flex flex-col items-start gap-2.5">
            <h2
              id="admin-not-found-title"
              className="m-0 font-display text-2xl leading-tight font-extrabold"
            >
              {NOT_FOUND_TITLE}
            </h2>
            <p className="m-0 text-ink-soft">{NOT_FOUND_HINT}</p>
            <Link
              to={ADMIN_MENU_PATH}
              className={buttonVariants({ variant: 'primary', size: 'md' })}
            >
              Về trang quản trị
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
