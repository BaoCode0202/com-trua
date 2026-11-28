import { copyText } from '@client/components/order/browser-actions';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@client/components/ui/table';
import {
  dishSummary,
  openPendingCount,
  shopMessage,
  simulatedPaidCount,
  type DishSummary,
  type OrdersBoard,
} from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { TabEmpty } from './OrdersParts';

interface ShopTabProps {
  board: OrdersBoard;
  now: Date;
}

/** Những gì tin gửi quán CHƯA tính: đơn trả bằng tiền giả lập, đơn còn chờ thanh toán. */
function ShopNotes({ board, now }: ShopTabProps) {
  const simulated = simulatedPaidCount(board.orders);
  const pending = openPendingCount(board.orders, now);
  if (simulated === 0 && pending === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13.5px]">
      {simulated > 0 && (
        <li className="flex items-start gap-2 font-semibold text-son-dark">
          <Icon name="alert" className="mt-0.5 size-4 flex-none" />
          Không tính {simulated} đơn trả bằng tiền giả lập.
        </li>
      )}
      {pending > 0 && (
        <li className="flex items-start gap-2 text-lua-ink">
          <Icon name="clock" className="mt-0.5 size-4 flex-none" />
          Còn {pending} đơn chờ thanh toán, chưa tính vào tin này.
        </li>
      )}
    </ul>
  );
}

function DishTable({ summary }: { summary: DishSummary[] }) {
  const portions = summary.reduce((sum, dish) => sum + dish.qty, 0);
  return (
    <Table label="Số suất theo món" variant="bare" className="text-[15px]">
      <TableHeader className="border-b-0 bg-transparent text-[12.5px] tracking-[0.06em]">
        <TableRow className="border-b-0">
          <TableHead className="h-9 px-2 font-bold text-ink-muted">Món</TableHead>
          <TableHead className="h-9 px-2 text-right font-bold text-ink-muted">Số suất</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {summary.map((dish) => (
          <TableRow key={dish.menuItemId} className="border-t-[1.5px] border-b-0">
            <TableCell className="h-11 px-2 font-semibold">{dish.dishName}</TableCell>
            <TableCell className="h-11 px-2 text-right font-display text-lg font-extrabold tabular-nums">
              {dish.qty}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter className="bg-transparent">
        <TableRow>
          <TableCell className="h-11 px-2 font-extrabold">Tổng</TableCell>
          <TableCell className="h-11 px-2 text-right font-display text-xl font-extrabold tabular-nums">
            {portions}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

async function copyMessage(message: string): Promise<void> {
  if (await copyText(message)) {
    showToast({ kind: 'success', title: 'Đã chép tin nhắn gửi quán', icon: 'copy' });
    return;
  }
  showToast({
    kind: 'error',
    title: 'Chưa chép được',
    description: 'Trình duyệt chặn chép tự động, bạn bôi đen tin nhắn rồi chép tay nhé.',
  });
}

/**
 * Tab "Gửi quán": tổng suất theo món của đơn đã trả bằng tiền thật, tin nhắn chép để gửi quán, và
 * lời nhắc những đơn chưa tính (giả lập, còn chờ thanh toán).
 */
export function ShopTab({ board, now }: ShopTabProps) {
  if (!board.menu) {
    return (
      <TabEmpty
        icon="tray"
        tone="lua-bg"
        title="Ngày này chưa có menu"
        hint="Lên menu ở trang Mâm hôm nay, có người đặt và trả tiền thì món sẽ hiện ở đây."
      />
    );
  }
  const summary = dishSummary(board.orders);
  if (summary.length === 0) {
    return (
      <div className="flex flex-col items-center pb-6">
        <TabEmpty
          icon="bowl"
          tone="lua-bg"
          title="Chưa có đơn nào thanh toán"
          hint="Đơn chuyển khoản xong sẽ được cộng vào đây để gửi quán."
        />
        <ShopNotes board={board} now={now} />
      </div>
    );
  }

  const message = shopMessage(board.menu.menuDate, summary);
  return (
    <div className="flex flex-wrap gap-6 p-4 sm:p-[18px]">
      <div className="min-w-0 flex-[1_1_360px]">
        <DishTable summary={summary} />
      </div>
      <figure className="m-0 flex min-w-0 flex-[1_1_300px] flex-col gap-2.5">
        <figcaption className="text-[13.5px] font-bold text-ink-muted">
          Tin nhắn gửi quán
        </figcaption>
        <pre className="m-0 rounded-lg border-2 border-dashed border-line-dash bg-paper p-3.5 font-mono text-[13.5px] leading-relaxed break-words whitespace-pre-wrap text-ink">
          {message}
        </pre>
        <ShopNotes board={board} now={now} />
        <Button
          variant="ink"
          size="sm"
          className="self-start rounded-lg font-body text-[15px] font-bold shadow-none"
          onClick={() => void copyMessage(message)}
        >
          <Icon name="copy" className="size-[18px]" />
          Chép để gửi quán
        </Button>
      </figure>
    </div>
  );
}
