import type { RefObject } from 'react';
import { Button } from '@client/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@client/components/ui/table';
import {
  canAdminCancel,
  deliveryOrders,
  type BoardOrder,
  type OrdersBoard,
} from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import { AdminCancelDialog } from './AdminCancelDialog';
import { OrderStatusChip, SimulatedChip, TabEmpty } from './OrdersParts';
import { linesText } from './orders-view';
import { useRowDialog } from './useRowDialog';

interface DeliveryTabProps {
  board: OrdersBoard;
  now: Date;
  fallbackRef: RefObject<HTMLElement | null>;
}

type OpenCancel = (order: BoardOrder, trigger: HTMLElement) => void;

interface CancelButtonProps {
  order: BoardOrder;
  onCancel: OpenCancel;
  className?: string;
}

function CancelButton({ order, onCancel, className }: CancelButtonProps) {
  if (!canAdminCancel(order)) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={`Hủy đơn ${order.code} của ${order.customerName}`}
      className={cn(
        'rounded-md border-2 px-3 font-body text-[13.5px] font-bold text-son-dark shadow-none',
        className,
      )}
      onClick={(event) => onCancel(order, event.currentTarget)}
    >
      Hủy đơn
    </Button>
  );
}

const CELL = 'px-2 py-2.5';

function DeliveryTable({ orders, onCancel }: { orders: BoardOrder[]; onCancel: OpenCancel }) {
  return (
    <Table label="Danh sách phát cơm" variant="bare" className="text-[14.5px]">
      <TableHeader className="border-b-0 bg-transparent text-[12.5px] tracking-[0.06em]">
        <TableRow className="border-b-0">
          <TableHead className="pl-[18px] font-bold text-ink-muted">Người đặt</TableHead>
          <TableHead className="px-2 font-bold text-ink-muted">Mã đơn</TableHead>
          <TableHead className="px-2 font-bold text-ink-muted">Món</TableHead>
          <TableHead className="px-2 font-bold text-ink-muted">Ghi chú</TableHead>
          <TableHead className="px-2 font-bold text-ink-muted">Trạng thái</TableHead>
          <TableHead className="pr-[18px] text-right font-bold text-ink-muted">Thao tác</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id} className="border-t-[1.5px] border-b-0">
            <TableCell className={cn(CELL, 'pl-[18px] font-bold')}>{order.customerName}</TableCell>
            <TableCell className={cn(CELL, 'font-mono text-[13.5px]')}>{order.code}</TableCell>
            <TableCell className={CELL}>{linesText(order.lines)}</TableCell>
            <TableCell className={cn(CELL, 'text-ink-muted')}>{order.note ?? '—'}</TableCell>
            <TableCell className={CELL}>
              <span className="flex flex-col items-start gap-1">
                <OrderStatusChip status={order.status} />
                {order.isSimulated && <SimulatedChip size="short" />}
              </span>
            </TableCell>
            <TableCell className={cn(CELL, 'py-1.5 pr-[18px] text-right')}>
              <CancelButton order={order} onCancel={onCancel} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Dưới 768px bảng thành từng thẻ xếp chồng. */
function DeliveryCards({ orders, onCancel }: { orders: BoardOrder[]; onCancel: OpenCancel }) {
  return (
    <ul aria-label="Danh sách phát cơm" className="m-0 flex list-none flex-col gap-3 p-3.5">
      {orders.map((order) => (
        <li
          key={order.id}
          className="flex flex-col gap-1.5 rounded-2xl border-2 border-ink bg-paper-raised p-3.5"
        >
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold">{order.customerName}</span>
            <span className="flex flex-wrap gap-1.5">
              <OrderStatusChip status={order.status} />
              {order.isSimulated && <SimulatedChip size="short" />}
            </span>
          </span>
          <span className="font-mono text-[13px] text-ink-muted">{order.code}</span>
          <span>{linesText(order.lines)}</span>
          {order.note && <span className="text-sm text-ink-muted">Ghi chú: {order.note}</span>}
          <CancelButton order={order} onCancel={onCancel} className="mt-1 self-end" />
        </li>
      ))}
    </ul>
  );
}

/** Tab "Phát cơm": theo người đặt, kèm trạng thái và nút admin hủy đơn. */
export function DeliveryTab({ board, now, fallbackRef }: DeliveryTabProps) {
  const orders = deliveryOrders(board.orders, now);
  const dialog = useRowDialog({ fallbackRef, items: board.orders, idOf: (order) => order.id });

  // Hộp luôn được vẽ: hủy đơn cuối cùng thì danh sách trống nhưng hộp vẫn phải đóng êm.
  const content =
    orders.length === 0 ? (
      <TabEmpty
        icon="bowl"
        tone="lua-bg"
        title={board.menu ? 'Chưa có ai đặt cơm ngày này' : 'Ngày này chưa có menu'}
        hint="Đơn đã trả và đơn còn đang chờ chuyển khoản sẽ hiện ở đây, xếp theo tên."
      />
    ) : (
      <>
        <div className="hidden md:block">
          <DeliveryTable orders={orders} onCancel={dialog.openFor} />
        </div>
        <div className="md:hidden">
          <DeliveryCards orders={orders} onCancel={dialog.openFor} />
        </div>
      </>
    );
  return (
    <>
      {content}
      <AdminCancelDialog dialog={dialog} />
    </>
  );
}
