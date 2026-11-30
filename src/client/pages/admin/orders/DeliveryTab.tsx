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
  type BoardMenu,
  type BoardOrder,
  type OrdersBoard,
} from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import { AdminCancelDialog } from './AdminCancelDialog';
import { OrderLines } from './OrderLines';
import { OrderStatusChip, SimulatedChip, TabEmpty } from './OrdersParts';
import { SwapDialog } from './SwapDialog';
import { canSwapOrder } from './swap-view';
import { useRowDialog } from './useRowDialog';

interface DeliveryTabProps {
  board: OrdersBoard;
  now: Date;
  fallbackRef: RefObject<HTMLElement | null>;
}

type OpenRowDialog = (order: BoardOrder, trigger: HTMLElement) => void;

interface RowActionsProps {
  order: BoardOrder;
  menu: BoardMenu | null;
  onSwap: OpenRowDialog;
  onCancel: OpenRowDialog;
  className?: string;
}

const ACTION_CLASS = 'rounded-md border-2 px-3 font-body text-[13.5px] font-bold shadow-none';

/** "Đổi món" (đơn còn hiệu lực, cơm chưa tới) và "Hủy đơn" của một đơn. */
function RowActions({ order, menu, onSwap, onCancel, className }: RowActionsProps) {
  const canSwap = canSwapOrder(order, menu);
  const canCancel = canAdminCancel(order);
  if (!canSwap && !canCancel) return null;
  return (
    <span className={cn('inline-flex flex-wrap justify-end gap-2', className)}>
      {canSwap && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Đổi món đơn ${order.code} của ${order.customerName}`}
          className={cn(ACTION_CLASS, 'text-ink')}
          onClick={(event) => onSwap(order, event.currentTarget)}
        >
          Đổi món
        </Button>
      )}
      {canCancel && (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Hủy đơn ${order.code} của ${order.customerName}`}
          className={cn(ACTION_CLASS, 'text-son-dark')}
          onClick={(event) => onCancel(order, event.currentTarget)}
        >
          Hủy đơn
        </Button>
      )}
    </span>
  );
}

const CELL = 'px-2 py-2.5';

interface DeliveryListProps {
  orders: BoardOrder[];
  menu: BoardMenu | null;
  onSwap: OpenRowDialog;
  onCancel: OpenRowDialog;
}

function DeliveryTable({ orders, menu, onSwap, onCancel }: DeliveryListProps) {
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
            <TableCell className={cn(CELL, 'py-1.5')}>
              <OrderLines lines={order.lines} />
            </TableCell>
            <TableCell className={cn(CELL, 'text-ink-muted')}>{order.note ?? '—'}</TableCell>
            <TableCell className={CELL}>
              <span className="flex flex-col items-start gap-1">
                <OrderStatusChip status={order.status} />
                {order.isSimulated && <SimulatedChip size="short" />}
              </span>
            </TableCell>
            <TableCell className={cn(CELL, 'py-1.5 pr-[18px] text-right')}>
              <RowActions
                order={order}
                menu={menu}
                onSwap={onSwap}
                onCancel={onCancel}
                className="flex-nowrap"
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Dưới 768px bảng thành từng thẻ xếp chồng. */
function DeliveryCards({ orders, menu, onSwap, onCancel }: DeliveryListProps) {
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
          <OrderLines lines={order.lines} />
          {order.note && <span className="text-sm text-ink-muted">Ghi chú: {order.note}</span>}
          <RowActions
            order={order}
            menu={menu}
            onSwap={onSwap}
            onCancel={onCancel}
            className="mt-1 self-end"
          />
        </li>
      ))}
    </ul>
  );
}

/** Tab "Phát cơm": theo người đặt, kèm trạng thái, nút đổi món và nút admin hủy đơn. */
export function DeliveryTab({ board, now, fallbackRef }: DeliveryTabProps) {
  const orders = deliveryOrders(board.orders, now);
  const idOf = (order: BoardOrder) => order.id;
  const cancelDialog = useRowDialog({ fallbackRef, items: board.orders, idOf });
  const swapDialog = useRowDialog({ fallbackRef, items: board.orders, idOf });
  const list = {
    orders,
    menu: board.menu,
    onSwap: swapDialog.openFor,
    onCancel: cancelDialog.openFor,
  };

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
          <DeliveryTable {...list} />
        </div>
        <div className="md:hidden">
          <DeliveryCards {...list} />
        </div>
      </>
    );
  return (
    <>
      {content}
      <AdminCancelDialog dialog={cancelDialog} />
      {board.menu && <SwapDialog dialog={swapDialog} menuDate={board.menu.menuDate} />}
    </>
  );
}
