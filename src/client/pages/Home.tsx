import { Link } from 'react-router';
import { SignOutButton } from '@client/components/SignOutButton';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';

// Trang giữ chỗ của Phase 2 để kiểm tra đăng nhập. "Mâm hôm nay" làm ở Phase 5.
export function HomePage() {
  const { session } = useSession();
  const profile = useProfile(session?.user.id);

  const displayName = profile.data?.full_name ?? session?.user.email ?? '';
  const isAdmin = profile.data?.role === 'admin';

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section aria-labelledby="home-heading" className="w-full max-w-sm text-center">
        <h1 id="home-heading" className="text-3xl font-bold">
          Cơm Trưa nhà mình
        </h1>
        <p className="mt-3">Chào {displayName}! Mâm cơm hôm nay sẽ hiện ở đây.</p>

        {isAdmin && (
          <p className="mt-6">
            <Link
              to="/admin"
              className="inline-flex min-h-11 items-center font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Vào trang admin
            </Link>
          </p>
        )}

        <SignOutButton />
      </section>
    </main>
  );
}
