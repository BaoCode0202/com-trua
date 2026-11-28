import { Link } from 'react-router';
import { PageShell } from '@client/components/layout/PageShell';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Card } from '@client/components/ui/card';

// Trang giữ chỗ để kiểm tra quyền admin. Các trang admin thật làm ở Phase 4 và 8.
export function AdminHomePage() {
  return (
    <PageShell>
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Card variant="panel" className="max-w-[560px] p-6 sm:p-8">
          <section aria-labelledby="admin-heading" className="flex flex-col items-start gap-4">
            <h1
              id="admin-heading"
              className="m-0 font-display text-(length:--type-display) leading-[1.1] font-extrabold"
            >
              Khu vực admin
            </h1>
            <p className="m-0 text-ink-soft">Bạn đang đăng nhập với quyền admin.</p>
            <Link to="/" className={buttonVariants({ variant: 'outline', size: 'md' })}>
              Về trang chủ
            </Link>
          </section>
        </Card>
      </main>
    </PageShell>
  );
}
