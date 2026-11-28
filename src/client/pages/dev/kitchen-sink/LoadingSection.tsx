import { BrandWordmark } from '@client/components/brand/BrandLogo';
import { KhungTranh } from '@client/components/brand/KhungTranh';
import { DishCardSkeleton, DishRowSkeleton } from '@client/components/loading/DishSkeleton';
import { LoadingDots } from '@client/components/loading/LoadingDots';
import { LoadingScreenView } from '@client/components/loading/LoadingScreenView';
import { QrLoading } from '@client/components/loading/QrLoading';
import { RouteProgressTrack } from '@client/components/loading/RouteProgressBar';
import { Button } from '@client/components/ui/button';
import { Card, CardBand } from '@client/components/ui/card';
import { Skeleton } from '@client/components/ui/skeleton';
import { KitchenSection, Specimen } from './Section';

// Bố cục theo mockup TrangThaiTai. Khung "Mâm hôm nay đang tải" ở đây ghép từ các khối skeleton
// dùng chung; trang thật (Phase 5) sẽ ghép lại theo bố cục thật của nó.

const CARD_NAME_WIDTHS = ['w-[78%]', 'w-[64%]', 'w-[86%]'] as const;
const ROW_NAME_WIDTHS = ['w-4/5', 'w-[62%]', 'w-[74%]', 'w-[58%]'] as const;
const FRAME_CLASS =
  'overflow-hidden rounded-5xl border-[2.5px] border-ink bg-paper shadow-xl h-[640px]';

function DesktopMenuSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Đang tải mâm cơm" className={FRAME_CLASS}>
      <div className="flex h-[70px] items-center justify-between border-b-[3px] border-ink bg-paper-raised px-8">
        <BrandWordmark />
        <Skeleton className="h-10 w-[130px] rounded-full" />
      </div>
      <div className="flex gap-10 px-8 pt-[30px] pb-6">
        <div className="flex flex-1 flex-col gap-3.5">
          <Skeleton className="h-[26px] w-[140px] rounded-md" />
          <Skeleton className="h-[52px] w-[520px] max-w-full rounded-lg" />
          <Skeleton className="h-[52px] w-[380px] max-w-full rounded-lg" />
          <Skeleton className="h-4 w-[460px] max-w-full" />
          <div className="flex items-center gap-3.5 pt-1.5">
            <span className="flex h-[84px] w-[130px] items-center justify-center rounded-lg border-[2.5px] border-dashed border-line-dash font-hand text-[17px] text-ink-muted">
              đếm giờ…
            </span>
            <Skeleton className="h-9 w-[220px] rounded-full" />
          </div>
        </div>
        <KhungTranh
          className="hidden h-[230px] w-[340px] flex-none rotate-[1.5deg] rounded-5xl p-[9px] shadow-2xl lg:block"
          innerClassName="size-full rounded-xl border-line-dash"
        >
          <Skeleton className="size-full rounded-none" />
        </KhungTranh>
      </div>
      <div className="flex gap-7 px-8">
        <div className="grid flex-1 grid-cols-3 gap-[22px]">
          {CARD_NAME_WIDTHS.map((width) => (
            <DishCardSkeleton key={width} nameWidthClass={width} />
          ))}
        </div>
        <Card className="hidden h-[250px] w-[300px] flex-none rounded-5xl lg:block">
          <CardBand className="h-14 py-0 text-[21px]">Mâm của bạn</CardBand>
          <div className="flex flex-col gap-3 p-[18px]">
            <Skeleton className="h-4 w-[90%]" />
            <Skeleton className="h-4 w-[70%]" />
            <Skeleton className="mt-[18px] h-[52px] rounded-xl" />
          </div>
        </Card>
      </div>
    </div>
  );
}

function MobileMenuSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Đang tải mâm cơm" className={FRAME_CLASS}>
      <div className="flex h-[60px] items-center justify-between border-b-[3px] border-ink bg-paper-raised px-3.5">
        <span className="flex items-baseline gap-1.5">
          <span className="font-display text-[21px] font-extrabold">Cơm Trưa</span>
          <span className="font-hand text-lg text-son">nhà mình</span>
        </span>
        <Skeleton className="size-10 rounded-full" />
      </div>
      <div className="flex flex-col gap-2.5 px-3.5 py-4">
        <Skeleton className="h-[22px] w-[110px]" />
        <Skeleton className="h-[38px] w-[300px] max-w-full rounded-md" />
        <Skeleton className="h-[38px] w-[200px] rounded-md" />
        {ROW_NAME_WIDTHS.map((width) => (
          <DishRowSkeleton key={width} nameWidthClass={width} className="mt-1" />
        ))}
      </div>
    </div>
  );
}

function QrCreatingCard() {
  return (
    <Card variant="panel" role="status" aria-busy="true" aria-label="Đang tạo mã QR">
      <CardBand>Mã QR thanh toán</CardBand>
      <div className="flex flex-col items-center gap-3.5 p-[22px]">
        <QrLoading />
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </Card>
  );
}

function BusyControls() {
  return (
    <Card variant="panel" className="flex flex-col gap-4 overflow-visible p-[18px]">
      <div className="overflow-hidden rounded-xl border-2 border-ink bg-paper">
        <RouteProgressTrack />
        <p className="m-0 px-3.5 py-3 text-[13px] text-ink-muted">
          Thanh lúa chạy trên cùng khi chuyển trang
        </p>
      </div>
      <Button size="lg" isBusy busyLabel="Đang dọn mâm…" className="h-14 text-lg">
        Đặt cơm thôi!
      </Button>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="ink" size="pill" isBusy busyLabel="Đang thêm" className="text-sm">
          Chọn
        </Button>
        <Button size="sm" isBusy busyLabel="Đang hủy…">
          Hủy đơn
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button variant="soft" size="sm" isBusy busyLabel="Đang lưu…">
          Lưu
        </Button>
        <p
          role="status"
          className="m-0 flex h-11 items-center gap-0.5 px-1.5 font-hand text-[19px] text-ink-soft"
        >
          Đang tải thêm đơn
          <LoadingDots />
        </p>
      </div>
    </Card>
  );
}

function LoadingScreenPreviews() {
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_390px]">
      <Specimen label="Màn chờ toàn trang · vào app (desktop)">
        <div className="h-[760px] overflow-hidden rounded-5xl border-[2.5px] border-ink shadow-xl">
          <LoadingScreenView variant="boot" fill="parent" />
        </div>
      </Specimen>
      <Specimen label="Sau khi đăng nhập, chờ quá 8 giây (mobile)">
        <div className="h-[760px] overflow-hidden rounded-5xl border-[2.5px] border-ink shadow-xl">
          <LoadingScreenView variant="auth" fill="parent" showReload />
        </div>
      </Specimen>
    </div>
  );
}

export function LoadingSection() {
  return (
    <KitchenSection id="loading" title="Trạng thái đang tải" reference="TrangThaiTai, TaiTrang">
      <Specimen label="Mâm hôm nay đang tải (desktop)">
        <DesktopMenuSkeleton />
      </Specimen>
      <div className="grid items-start gap-8 pr-2 pb-2 md:grid-cols-2 lg:grid-cols-[390px_360px_minmax(0,1fr)]">
        <Specimen label="Mâm hôm nay đang tải (mobile)">
          <MobileMenuSkeleton />
        </Specimen>
        <Specimen label="Thanh toán: đang tạo mã QR">
          <QrCreatingCard />
        </Specimen>
        <Specimen label="Chuyển trang & nút đang xử lý">
          <BusyControls />
        </Specimen>
      </div>
      <LoadingScreenPreviews />
    </KitchenSection>
  );
}
