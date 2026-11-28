import { BatMenLam } from '@client/components/brand/BatMenLam';
import { CoiPattern } from '@client/components/brand/CoiPattern';
import { DoPaperBg } from '@client/components/brand/DoPaperBg';
import { KhungTranh } from '@client/components/brand/KhungTranh';
import { NuiSong } from '@client/components/brand/NuiSong';
import { ThuyenNan } from '@client/components/brand/ThuyenNan';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { cn } from '@client/lib/utils';
import { LoadingDots } from './LoadingDots';
import { LuaProgress } from './LuaProgress';

/** `boot`: lần đầu mở app. `auth`: đang xác nhận đăng nhập ở /auth/callback. */
export type LoadingVariant = 'boot' | 'auth';

interface LoadingScreenViewProps {
  variant: LoadingVariant;
  /** Chờ quá lâu: hiện thêm nút "Tải lại". */
  showReload?: boolean;
  onReload?: () => void;
  /** `screen`: cao bằng cửa sổ. `parent`: lấp đầy khối cha (xem trước trong kitchen-sink). */
  fill?: 'screen' | 'parent';
}

interface LoadingCopy {
  message: string;
  tip: string;
}

// Lời theo mockup TaiTrang. Mẹo của `boot` bỏ mốc "chốt mâm lúc 10:00": giờ chốt nằm trong
// settings ở DB, màn chờ hiện trước khi đọc được nên không ghi cứng.
const COPY: Readonly<Record<LoadingVariant, LoadingCopy>> = {
  boot: { message: 'Đang dọn mâm', tip: 'Mẹo nhỏ: đặt sớm kẻo hết món ngon!' },
  auth: { message: 'Đang xác nhận đăng nhập', tip: 'Xong là mâm của bạn được mang ra ngay' },
};

function SteamingBowlFrame() {
  return (
    <KhungTranh
      className="h-[184px] w-[236px] rotate-[-1.5deg] rounded-[22px] p-2 shadow-2xl @xl:h-[230px] @xl:w-[300px] @xl:rounded-[26px] @xl:p-2.5 @xl:shadow-3xl"
      innerClassName="size-full rounded-[14px] @xl:rounded-2xl"
    >
      <CoiPattern variant="red" />
      <BatMenLam
        steaming
        className="absolute top-1/2 left-1/2 size-[150px] -translate-x-1/2 -translate-y-[calc(50%-5px)] @xl:size-[190px] @xl:-translate-y-[calc(50%-7px)]"
      />
    </KhungTranh>
  );
}

function RiverScene() {
  return (
    <div className="relative">
      <NuiSong />
      <div
        aria-hidden="true"
        className="absolute bottom-2.5 left-1/2 -ml-[45px] w-[90px] animate-row [--row-reach:70px] [animation-duration:6s] @xl:bottom-3.5 @xl:-ml-[60px] @xl:w-[120px] @xl:[--row-reach:140px] @xl:[animation-duration:7s]"
      >
        <ThuyenNan className="w-full [--bob-lift:-2px] @xl:[--bob-lift:-3px]" />
      </div>
    </div>
  );
}

/**
 * Màn chờ toàn trang (TaiTrang, TaiTrangMobile), phần thuần hiển thị. Bố cục đổi theo bề rộng
 * của chính nó (container query) nên xem trước trong khung hẹp vẫn ra bản mobile.
 *
 * index.html chứa một bản tĩnh của `variant="boot"` để hiện trước khi JS tải xong.
 * Sửa ở đây thì chạy `npm test`: LoadingScreenView.test.tsx báo đoạn HTML cần chép lại.
 */
export function LoadingScreenView({
  variant,
  showReload = false,
  onReload,
  fill = 'screen',
}: LoadingScreenViewProps) {
  const copy = COPY[variant];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={copy.message}
      className={cn(
        '@container relative isolate flex flex-col overflow-hidden bg-paper text-ink',
        fill === 'screen' ? 'min-h-dvh' : 'h-full',
      )}
    >
      <DoPaperBg />
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-[18px] px-4 pt-6 pb-[4dvh] @xl:gap-[22px]">
        <SteamingBowlFrame />
        <div className="mt-1.5 flex items-baseline gap-2 whitespace-nowrap @xl:mt-2 @xl:gap-2.5">
          <span className="font-display text-4xl leading-none font-extrabold @xl:text-[46px]">
            Cơm Trưa
          </span>
          <span className="font-hand text-3xl leading-none text-son @xl:text-[38px]">nhà mình</span>
        </div>
        <p className="m-0 flex items-end gap-[3px] font-hand text-[26px] leading-none text-ink-soft [--dot-lift:-6px] @xl:gap-1 @xl:text-3xl @xl:[--dot-lift:-7px]">
          <span>{copy.message}</span>
          <LoadingDots />
        </p>
        <LuaProgress className="h-3 w-[230px] shadow-sm [--stripe-width:7px] @xl:h-3.5 @xl:w-[300px] @xl:shadow-md @xl:[--stripe-width:8px]" />
        <div className="relative flex flex-col items-center">
          <span className="flex max-w-[300px] items-center gap-2 rounded-2xl border-2 border-ink bg-paper-raised px-3.5 py-2 text-center text-[13.5px] leading-[1.4] font-semibold shadow-sm @xl:max-w-none @xl:rounded-full @xl:px-4 @xl:text-[14.5px]">
            <Icon
              name="star"
              strokeWidth={1.8}
              className="hidden size-[18px] fill-lua text-ink @xl:block"
            />
            {copy.tip}
          </span>
          {/* Đặt nổi bên dưới để lúc nút hiện ra, phần còn lại của màn chờ không bị xê dịch. */}
          {showReload && (
            <div className="absolute inset-x-0 top-full flex justify-center pt-[18px] @xl:pt-[22px]">
              <Button variant="outline" size="sm" onClick={onReload}>
                Tải lại
              </Button>
            </div>
          )}
        </div>
      </div>
      <RiverScene />
    </div>
  );
}
