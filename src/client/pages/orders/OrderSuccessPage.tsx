import { useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Seal } from '@client/components/brand/Seal';
import { ThuyenCom } from '@client/components/brand/ThuyenCom';
import { PageShell } from '@client/components/layout/PageShell';
import { journeySteps, successIntro } from '@client/components/order/payment-copy';
import { SuccessJourney, SuccessNote, SuccessReceipt } from '@client/components/order/SuccessParts';
import { ThuyenComStrip } from '@client/components/order/ThuyenComStrip';
import { Button } from '@client/components/ui/button';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Icon } from '@client/components/ui/icon';
import { useAccountName } from '@client/hooks/useAccountName';
import { useNow } from '@client/hooks/useNow';
import { useOrder } from '@client/hooks/useOrders';
import { usePaymentSettings } from '@client/hooks/usePaymentSettings';
import { describeError } from '@client/lib/describe-error';
import { HOME_PATH } from '@client/lib/login-intent';
import { orderPayPath } from '@client/lib/orders/order-paths';
import type { OrderView } from '@client/lib/orders/orders-repository';
import { getGivenName } from '@client/lib/person-name';
import { OrderNotice, OrderSkeleton } from './OrderParts';

/** Hành trình chỉ đổi theo giờ chốt: cập nhật mỗi phút là đủ. */
const TICK_MS = 60 * 1000;

function SuccessHero({ deliveryTime }: { deliveryTime: string | null }) {
  const givenName = getGivenName(useAccountName());
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Tiền về là trang tự chuyển sang đây (không ai bấm gì): đưa về đầu trang và đặt focus vào
  // tiêu đề, để người đang cuộn giữa trang thanh toán và trình đọc màn hình đều biết đã xong.
  useEffect(() => {
    window.scrollTo(0, 0);
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section aria-labelledby="success-title" className="flex flex-wrap items-center gap-12">
      <div className="flex min-w-0 flex-[999_1_460px] flex-col items-start gap-2.5 sm:gap-4">
        <Seal
          tone="nui"
          rotate={-3}
          className="flex-row gap-2 rounded-md py-1 pr-3.5 pl-2 font-display text-base font-extrabold tracking-[0.04em] [--seal-gap:3px] sm:rounded-lg sm:py-2 sm:pr-[18px] sm:pl-2.5 sm:text-xl sm:[--seal-gap:4px]"
        >
          <Icon name="check" strokeWidth={2.8} className="size-5 sm:size-[26px]" />
          ĐÃ NHẬN TIỀN
        </Seal>
        <span className="mt-1 -rotate-2 font-hand text-[25px] leading-none text-son sm:mt-2 sm:text-[32px]">
          {givenName ? `Xong rồi nhé, ${givenName}!` : 'Xong rồi nhé!'}
        </span>
        <h1
          ref={titleRef}
          id="success-title"
          tabIndex={-1}
          className="m-0 font-display text-[34px] leading-[1.05] font-extrabold text-balance outline-none sm:text-[64px] sm:leading-[1.02] sm:tracking-[-0.02em]"
        >
          Mâm cơm đã được chốt
        </h1>
        <p className="m-0 max-w-[520px] text-[14.5px] leading-normal text-pretty text-ink-soft sm:text-lg sm:leading-[1.6]">
          {successIntro(deliveryTime)}
        </p>
        <ThuyenComStrip className="w-full sm:hidden" />
        <Link
          to={HOME_PATH}
          className={buttonVariants({
            variant: 'primary',
            size: 'lg',
          })}
        >
          Về mâm hôm nay
          <Icon name="arrowRight" strokeWidth={2.6} className="size-5" />
        </Link>
      </div>
      <ThuyenCom className="hidden max-w-[520px] flex-[1_1_420px] sm:block" />
    </section>
  );
}

function SuccessContent({ order }: { order: OrderView }) {
  const now = useNow(TICK_MS);
  const deliveryTime = usePaymentSettings().data?.deliveryTime ?? null;
  return (
    <>
      <SuccessHero deliveryTime={deliveryTime} />
      <SuccessJourney steps={journeySteps(order, deliveryTime, now)} />
      <div className="flex flex-wrap items-stretch gap-4 sm:gap-7">
        <SuccessReceipt order={order} />
        <SuccessNote order={order} />
      </div>
    </>
  );
}

/**
 * Trang thành công (`/orders/:orderId/success`, PLAN mục 15.4, mockup ThanhCong). Đơn chưa trả đủ
 * thì quay về trang thanh toán.
 */
export function OrderSuccessPage() {
  const { orderId = '' } = useParams();
  const orderQuery = useOrder(orderId);
  const order = orderQuery.data;

  let content;
  if (orderQuery.isPending) content = <OrderSkeleton />;
  else if (orderQuery.isError) {
    content = (
      <OrderNotice title="Ối, chưa mở được đơn">
        <p className="m-0 text-ink-soft">{describeError(orderQuery.error)}</p>
        <Button onClick={() => void orderQuery.refetch()}>Thử lại</Button>
      </OrderNotice>
    );
  } else if (!order) {
    content = (
      <OrderNotice title="Không tìm thấy đơn này">
        <p className="m-0 text-ink-soft">
          Có thể đường dẫn bị sai, hoặc đơn này không phải của bạn.
        </p>
      </OrderNotice>
    );
  } else if (order.status !== 'paid') {
    return <Navigate to={orderPayPath(order.id)} replace />;
  } else content = <SuccessContent order={order} />;

  return (
    <PageShell>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-5 px-4 pt-4 pb-10 sm:gap-10 sm:px-6 sm:pt-12 sm:pb-[72px]">
        {content}
      </main>
    </PageShell>
  );
}
