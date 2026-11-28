import { Link } from 'react-router';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { TranhTrangAn } from '@client/components/brand/TranhTrangAn';
import { PageShell } from '@client/components/layout/PageShell';
import { SignOutButton } from '@client/components/SignOutButton';
import { buttonVariants } from '@client/components/ui/button-variants';
import { useAccountName } from '@client/hooks/useAccountName';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { getGivenName } from '@client/lib/person-name';

const EVERYONE = 'Cả nhà';

// Trang giữ chỗ: ai cũng xem được (PLAN mục 15.2). Đã dùng khung, chữ và tranh của design system;
// thẻ món, giỏ "Mâm của bạn" và đồng hồ chốt mâm làm ở Phase 5.
export function HomePage() {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);
  const accountName = useAccountName();

  const isSignedIn = status === 'signed-in';
  const isAdmin = isSignedIn && profile.data?.role === 'admin';
  // Lời chào gọi tên (từ đầu của họ tên, PLAN mục 14.5); chưa có tên thì chào chung "Cả nhà".
  const greetingName = (isSignedIn && getGivenName(accountName)) || EVERYONE;

  return (
    <PageShell>
      <main className="flex-1">
        <section aria-labelledby="home-heading">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-10 px-4 pt-6 pb-10 sm:px-6 sm:pt-[52px] sm:pb-14 lg:gap-14">
            <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-3.5 sm:gap-[18px]">
              <span className="-rotate-3 self-start font-hand text-[26px] leading-none text-son sm:text-[34px]">
                {greetingName} ơi,
              </span>
              <h1
                id="home-heading"
                className="m-0 font-display text-(length:--type-hero) leading-none font-extrabold tracking-[-0.02em] text-balance"
              >
                Trưa nay{' '}
                <span className="text-nui underline decoration-lua decoration-wavy decoration-[3px] underline-offset-8 sm:decoration-4 sm:underline-offset-[12px]">
                  ăn gì
                </span>{' '}
                đấy?
              </h1>
              <p className="m-0 max-w-[520px] text-[14.5px] leading-normal text-pretty text-ink-soft sm:text-[19px] sm:leading-[1.6]">
                Mâm cơm hôm nay sẽ hiện ở đây.
              </p>

              {isSignedIn && (
                <div className="flex flex-wrap items-start gap-3.5 pt-2">
                  {isAdmin && (
                    <Link
                      to="/admin"
                      className={buttonVariants({ variant: 'primary', size: 'lg' })}
                    >
                      Vào trang admin
                    </Link>
                  )}
                  <SignOutButton />
                </div>
              )}
            </div>
            <TranhTrangAn className="max-w-[540px] flex-[1_1_420px]" />
          </div>
          <SongNuoc />
          <div className="h-[3px] bg-ink" />
        </section>
      </main>
    </PageShell>
  );
}
