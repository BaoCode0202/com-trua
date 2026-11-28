import type { ReactNode } from 'react';
import { DishCardSkeleton, DishRowSkeleton } from '@client/components/loading/DishSkeleton';
import { Button } from '@client/components/ui/button';
import { IconBadge } from '@client/components/ui/icon-badge';
import { lineQty, maxQtyForItem, type CartLine } from '@client/lib/cart/cart';
import { describeError } from '@client/lib/describe-error';
import type { HomePhase, PublicMenuItem, PublicSettings } from '@client/lib/menu/home-menu';
import { cn } from '@client/lib/utils';
import { DishCard } from './DishCard';
import type { DishLayout } from './DishArt';
import { menuDescription } from './home-copy';
import type { DishCartActions } from './useDishCartActions';

const SKELETON_NAME_WIDTHS = ['w-[78%]', 'w-[62%]', 'w-[70%]', 'w-[55%]', 'w-[74%]', 'w-[66%]'];

interface MenuStateProps {
  /** Dữ liệu chưa có lần nào (đang tải lần đầu hoặc lỗi). */
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  isRetrying: boolean;
}

interface MenuSectionProps extends MenuStateProps {
  layout: DishLayout;
  phase: HomePhase | null;
  settings: PublicSettings | null;
  items: readonly PublicMenuItem[];
  lines: readonly CartLine[];
  actions: DishCartActions;
  className?: string;
}

const GRID_CLASS: Readonly<Record<DishLayout, string>> = {
  card: 'grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-6',
  row: 'flex flex-col gap-3',
};

function MenuSkeleton({ layout }: { layout: DishLayout }) {
  const widths = layout === 'card' ? SKELETON_NAME_WIDTHS : SKELETON_NAME_WIDTHS.slice(0, 4);
  return (
    <div role="status" aria-busy="true" className={GRID_CLASS[layout]}>
      <span className="sr-only">Đang dọn mâm…</span>
      {widths.map((width) =>
        layout === 'card' ? (
          <DishCardSkeleton key={width} nameWidthClass={width} />
        ) : (
          <DishRowSkeleton key={width} nameWidthClass={width} />
        ),
      )}
    </div>
  );
}

interface NoticeProps {
  title: string;
  children: ReactNode;
}

/** Khung giấy trống ở chỗ danh sách món: chưa có mâm, quán nghỉ, lỗi tải. */
function MenuNotice({ title, children }: NoticeProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-4xl border-[2.5px] border-dashed border-ink-faint bg-paper-raised/70 px-6 py-8">
      <IconBadge icon="bowlSad" tone="lua-bg" size="md" />
      <h3 className="m-0 font-display text-2xl leading-tight font-extrabold">{title}</h3>
      {children}
    </div>
  );
}

function MenuStateNotice({ isLoading, error, onRetry, isRetrying }: MenuStateProps) {
  if (isLoading && !error) return null;
  return (
    <MenuNotice title="Ối, chưa dọn được mâm">
      <p className="m-0 text-ink-soft">{describeError(error)}</p>
      <Button variant="outline" isBusy={isRetrying} busyLabel="Đang tải lại…" onClick={onRetry}>
        Thử lại
      </Button>
    </MenuNotice>
  );
}

/** Danh sách món của "Mâm cơm hôm nay" (NinhBinh: lưới thẻ; NinhBinhMobile: thẻ hàng ngang). */
function DishList({ layout, phase, settings, items, lines, actions }: MenuSectionProps) {
  if (phase === 'shop-closed') {
    return (
      <MenuNotice title="Hôm nay quán nghỉ">
        <p className="m-0 font-hand text-xl text-ink-soft">Hẹn cả nhà hôm khác nhé!</p>
      </MenuNotice>
    );
  }
  if (phase === 'none' || items.length === 0) {
    return (
      <MenuNotice title="Hôm nay chưa có mâm, chờ chút nhé">
        <p className="m-0 font-hand text-xl text-ink-soft">Quán dọn xong là món hiện ngay ở đây.</p>
      </MenuNotice>
    );
  }
  const maxQtyPerOrder = settings?.maxQtyPerOrder ?? 0;
  return (
    <div className={GRID_CLASS[layout]}>
      {items.map((item) => (
        <DishCard
          key={item.id}
          item={item}
          layout={layout}
          phase={phase ?? 'closed'}
          qty={lineQty(lines, item.id)}
          maxQty={maxQtyForItem(lines, item, maxQtyPerOrder)}
          onChoose={actions.choose}
          onQtyChange={actions.setQty}
        />
      ))}
    </div>
  );
}

/** Khối "Mâm cơm hôm nay": tiêu đề, dòng mô tả, danh sách món hoặc trạng thái thay thế. */
export function MenuSection(props: MenuSectionProps) {
  const { layout, phase, settings, items, isLoading, error, className } = props;
  const hasData = phase !== null && settings !== null;
  const showList = hasData && items.length > 0 && (phase === 'open' || phase === 'closed');

  return (
    <section
      aria-labelledby="mam-title"
      className={cn('flex min-w-0 flex-col gap-3 sm:gap-[26px]', className)}
    >
      <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5">
        <span className="hidden font-hand text-2xl text-nui sm:block">hôm nay quán nấu</span>
        <h2
          id="mam-title"
          className="m-0 font-display text-[25px] leading-[1.05] font-extrabold sm:text-[44px]"
        >
          Mâm cơm hôm nay
        </h2>
        {showList && settings && (
          <>
            <span className="font-hand text-lg text-nui sm:hidden">{items.length} món</span>
            <p className="m-0 hidden pt-1.5 text-[15px] text-ink-muted sm:block">
              {menuDescription(items.length, settings)}
            </p>
          </>
        )}
      </div>
      {!hasData && isLoading && !error && <MenuSkeleton layout={layout} />}
      {!hasData && <MenuStateNotice {...props} />}
      {hasData && <DishList {...props} />}
    </section>
  );
}
