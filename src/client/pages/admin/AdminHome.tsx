import { Link } from 'react-router';

// Trang giữ chỗ của Phase 2 để kiểm tra quyền admin. Các trang admin thật làm ở Phase 4 và 8.
export function AdminHomePage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section aria-labelledby="admin-heading" className="w-full max-w-sm text-center">
        <h1 id="admin-heading" className="text-3xl font-bold">
          Khu vực admin
        </h1>
        <p className="mt-3">Bạn đang đăng nhập với quyền admin.</p>
        <p className="mt-6">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Về trang chủ
          </Link>
        </p>
      </section>
    </main>
  );
}
