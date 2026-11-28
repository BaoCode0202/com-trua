import { monthTotal, type MyOrder } from '@client/lib/orders/my-orders';
import { formatVnd } from '@shared/money';
import { monthMeals } from './my-orders-view';

interface MonthCardProps {
  orders: readonly MyOrder[];
  now: Date;
  /** Tên gọi ("Trung"); không có thì "Tháng 11 của bạn". */
  givenName: string | null;
}

/** Thẻ vàng "Tháng 11 của Trung": số bữa và tổng tiền các đơn đã thanh toán trong tháng. */
export function MonthCard({ orders, now, givenName }: MonthCardProps) {
  const { month, total } = monthTotal(orders, now);
  const meals = monthMeals(orders, now);

  return (
    <section
      aria-labelledby="month-card-title"
      className="flex flex-col gap-1.5 rounded-6xl border-[2.5px] border-ink bg-lua-bg px-[22px] py-5 text-lua-ink shadow-2xl"
    >
      <h2 id="month-card-title" className="m-0 font-hand text-2xl font-normal">
        Tháng {month} của {givenName ?? 'bạn'}
      </h2>
      <p className="m-0 flex flex-wrap items-baseline gap-x-[18px] gap-y-1">
        <span className="flex items-baseline gap-1.5 text-ink">
          <span className="font-display text-[44px] leading-none font-extrabold tabular-nums">
            {meals}
          </span>
          <span className="font-bold">bữa</span>
        </span>
        <span className="font-display text-[28px] leading-none font-extrabold text-son-dark tabular-nums">
          {formatVnd(total)}
        </span>
      </p>
      <p className="m-0 text-sm">Chỉ tính đơn đã thanh toán, không tính đơn đã hủy.</p>
    </section>
  );
}
