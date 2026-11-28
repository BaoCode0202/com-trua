import { Link } from 'react-router';
import { SongNuoc } from '@client/components/brand/SongNuoc';
import { TranhTrangAn } from '@client/components/brand/TranhTrangAn';
import { SignOutButton } from '@client/components/SignOutButton';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Chip } from '@client/components/ui/chip';
import { Icon } from '@client/components/ui/icon';
import type { HomePhase, PublicMenu, PublicSettings } from '@client/lib/menu/home-menu';
import { formatVnClock, formatVnDayLabel, vnDateOf } from '@shared/time';
import { ClosingSeal } from './ClosingSeal';
import { clockPhrase, heroIntro, type HeroIntroInput } from './home-copy';
import { TrangAnStrip } from './TrangAnStrip';

interface HomeHeroProps {
  /** "Lan" hoặc "Cả nhà". */
  greetingName: string;
  phase: HomePhase | null;
  menu: PublicMenu | null;
  settings: PublicSettings | null;
  itemCount: number;
  now: Date;
  isSignedIn: boolean;
  isAdmin: boolean;
}

function introInput(props: HomeHeroProps): HeroIntroInput | null {
  const { phase, menu, settings, itemCount, now } = props;
  if (!phase || !settings) return null;
  const isOtherDay = menu !== null && menu.menuDate !== vnDateOf(now);
  return {
    phase,
    itemCount,
    cutoffClock: menu ? formatVnClock(menu.closesAt) : null,
    deliveryTime: settings.deliveryTime,
    otherDayLabel: isOtherDay && menu ? formatVnDayLabel(menu.menuDate) : null,
  };
}

/** Câu ngắn cạnh dấu triện ở mobile: "Quán dọn sẵn 10 món. Cơm về tận văn phòng lúc 11:45." */
function MobileIntro({ intro }: { intro: HeroIntroInput }) {
  if (intro.phase !== 'open') return <>{heroIntro(intro)}</>;
  return (
    <>
      Quán dọn sẵn {intro.itemCount} món.
      {intro.deliveryTime && (
        <>
          {' '}
          Cơm về tận văn phòng lúc <strong className="text-ink">{intro.deliveryTime}</strong>.
        </>
      )}
    </>
  );
}

function HeroChips({ cutoffClock }: { cutoffClock: string }) {
  const chipIcon = 'size-[18px] text-nui';
  return (
    <div className="hidden flex-col gap-2.5 sm:flex">
      <Chip icon={<Icon name="qr" strokeWidth={2.2} className={chipIcon} />}>
        Quét QR là xong, tự xác nhận
      </Chip>
      <Chip icon={<Icon name="undo" strokeWidth={2.2} className={chipIcon} />}>
        Đổi ý thì hủy trước {clockPhrase(cutoffClock)}
      </Chip>
    </div>
  );
}

/** Lời chào, tiêu đề, dấu triện đếm ngược và tranh Tràng An (NinhBinh, NinhBinhMobile). */
export function HomeHero(props: HomeHeroProps) {
  const { greetingName, phase, menu, now, isSignedIn, isAdmin } = props;
  const intro = introInput(props);

  return (
    <section aria-labelledby="home-heading">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-10 px-4 pt-4 sm:px-6 sm:pt-[52px] sm:pb-14 lg:gap-14">
        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-2.5 sm:gap-[18px]">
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
          {intro && (
            <p className="m-0 hidden max-w-[520px] text-[19px] leading-[1.6] text-pretty text-ink-soft sm:block">
              {heroIntro(intro)}
            </p>
          )}
          <div className="flex items-center gap-3.5 pt-1 sm:flex-wrap sm:gap-[18px] sm:pt-1.5">
            <ClosingSeal phase={phase} closesAt={menu?.closesAt ?? null} now={now} />
            {intro && (
              <p className="m-0 text-[14.5px] leading-normal text-ink-soft sm:hidden">
                <MobileIntro intro={intro} />
              </p>
            )}
            {phase === 'open' && menu && <HeroChips cutoffClock={formatVnClock(menu.closesAt)} />}
          </div>
          {isSignedIn && (
            <div className="flex flex-wrap items-start gap-3.5 pt-2">
              {isAdmin && (
                <Link to="/admin" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
                  Vào trang admin
                </Link>
              )}
              <SignOutButton />
            </div>
          )}
        </div>
        <TranhTrangAn className="hidden max-w-[540px] flex-[1_1_420px] sm:block" />
      </div>
      <TrangAnStrip className="sm:hidden" />
      <SongNuoc size="sm" className="sm:hidden" />
      <SongNuoc className="hidden sm:block" />
      <div className="h-[3px] bg-ink" />
    </section>
  );
}
