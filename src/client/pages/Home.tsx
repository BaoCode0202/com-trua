import { Link, useLocation, useNavigate } from 'react-router';
import { SignOutButton } from '@client/components/SignOutButton';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { buildLoginSearch, type LoginNavigationState } from '@client/lib/login-intent';

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
const EVERYONE = 'Cả nhà';

// Trang giữ chỗ của Phase 2: ai cũng xem được (PLAN mục 15.2). "Mâm hôm nay" thật làm ở Phase 5.
export function HomePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);

  const isSignedIn = status === 'signed-in';
  const isSignedOut = status === 'signed-out';
  const isAdmin = isSignedIn && profile.data?.role === 'admin';
  const greetingName = isSignedIn
    ? (profile.data?.full_name ?? session?.user.email ?? EVERYONE)
    : EVERYONE;

  function openLoginDialog() {
    const returnTo = `${location.pathname}${location.search}`;
    const state: LoginNavigationState = { openedInApp: true };
    // Giữ nguyên tham số riêng của trang; đóng modal thì lùi lại đúng một bước lịch sử.
    navigate({ search: buildLoginSearch({ returnTo }, location.search) }, { state });
  }

  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <section aria-labelledby="home-heading" className="w-full max-w-sm text-center">
        <h1 id="home-heading" className="text-3xl font-bold">
          Cơm Trưa nhà mình
        </h1>
        <p className="mt-3">{greetingName} ơi, trưa nay ăn gì đấy?</p>
        <p className="mt-1">Mâm cơm hôm nay sẽ hiện ở đây.</p>

        {isSignedOut && (
          <button
            type="button"
            onClick={openLoginDialog}
            className={`mt-6 min-h-11 w-full rounded-xl border-2 border-foreground px-5 py-3 font-semibold ${FOCUS_RING}`}
          >
            Đăng nhập
          </button>
        )}

        {isAdmin && (
          <p className="mt-6">
            <Link
              to="/admin"
              className={`inline-flex min-h-11 items-center font-semibold underline ${FOCUS_RING}`}
            >
              Vào trang admin
            </Link>
          </p>
        )}

        {isSignedIn && <SignOutButton />}
      </section>
    </main>
  );
}
