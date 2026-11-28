import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@client/components/ui/button';
import { Input } from '@client/components/ui/input';
import { showErrorToast } from '@client/lib/admin/notify';
import {
  isSimulatedSepayId,
  type OrderLookup,
  type UnmatchedTransaction,
} from '@client/lib/admin/orders-board';
import { fetchOrderByCode } from '@client/lib/admin/orders-board-repository';
import { assignTransactionBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import { SimulatedChip } from './OrdersParts';
import { formatVnDateTime } from './orders-view';

type RowAction = (transaction: UnmatchedTransaction, trigger: HTMLElement) => void;

interface TransactionRowProps {
  transaction: UnmatchedTransaction;
  /** Đã tra ra đơn: mở hộp hỏi lại trước khi gán. */
  onAssign: (transaction: UnmatchedTransaction, order: OrderLookup, trigger: HTMLElement) => void;
  onRefund: RowAction;
  onIgnore: RowAction;
}

const NOT_FOUND_MESSAGE = 'Không có đơn nào mang mã này';

function TransactionInfo({ transaction }: { transaction: UnmatchedTransaction }) {
  const time = transaction.transactionDate ? formatVnDateTime(transaction.transactionDate) : '—';
  return (
    <div className="flex min-w-[240px] flex-1 flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-extrabold">
        <span>
          {time} ·{' '}
          <span className="font-display text-son-dark">{formatVnd(transaction.amount)}</span>
        </span>
        {isSimulatedSepayId(transaction.sepayId) && <SimulatedChip />}
      </span>
      <span className="text-sm break-words">
        Nội dung:{' '}
        <code className="rounded-xs bg-paper px-1.5 py-px font-mono">
          {transaction.content || '(trống)'}
        </code>
      </span>
      <span className="text-[13px] text-ink-muted">
        {transaction.referenceCode && `Mã tham chiếu ngân hàng: ${transaction.referenceCode} · `}
        GD {transaction.sepayId}
      </span>
    </div>
  );
}

/**
 * Một giao dịch chưa khớp (mockup AdminDonHang): gán vào đơn theo mã (tra đơn rồi hỏi lại), tạo
 * yêu cầu hoàn, hoặc bỏ qua (nút phụ, nằm dưới).
 */
export function TransactionRow({ transaction, onAssign, onRefund, onIgnore }: TransactionRowProps) {
  const [code, setCode] = useState(transaction.code ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isLooking, setIsLooking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const assignRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const txLabel = `GD ${transaction.sepayId}`;

  function showError(message: string): void {
    setError(message);
    inputRef.current?.focus();
  }

  async function lookUp(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const parsed = assignTransactionBodySchema.safeParse({ orderCode: code });
    if (!parsed.success) {
      showError(parsed.error.issues[0]?.message ?? 'Mã đơn chưa đúng');
      return;
    }
    setError(null);
    setIsLooking(true);
    try {
      const order = await fetchOrderByCode(parsed.data.orderCode);
      if (!order) showError(NOT_FOUND_MESSAGE);
      else if (assignRef.current) onAssign(transaction, order, assignRef.current);
    } catch (lookupError) {
      showErrorToast(`Chưa tìm được đơn ${parsed.data.orderCode}`, lookupError);
    } finally {
      setIsLooking(false);
    }
  }

  return (
    <li className="flex flex-wrap items-start gap-x-[18px] gap-y-3 border-b-[1.5px] border-dashed border-line-dash px-4 py-4 last:border-b-0 sm:px-[18px]">
      <TransactionInfo transaction={transaction} />
      <div className="flex flex-col gap-1.5 max-sm:w-full sm:items-end">
        <form
          noValidate
          onSubmit={(event) => void lookUp(event)}
          className="flex flex-wrap items-start gap-2.5"
        >
          <div className="flex w-full flex-col gap-1 sm:w-[200px]">
            <label htmlFor={inputId} className="sr-only">
              Mã đơn để gán giao dịch {txLabel}
            </label>
            <Input
              ref={inputRef}
              id={inputId}
              value={code}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Mã đơn, VD CMA7K2Q9"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => setCode(event.target.value)}
              className="font-mono uppercase placeholder:font-body placeholder:normal-case"
            />
            {error && (
              <p id={errorId} className="m-0 text-[12.5px] font-semibold text-son-dark">
                {error}
              </p>
            )}
          </div>
          <Button
            ref={assignRef}
            type="submit"
            variant="ink"
            size="sm"
            isBusy={isLooking}
            busyLabel="Đang tìm đơn…"
            aria-label={`Gán vào đơn (${txLabel})`}
            className="rounded-lg font-body text-[15px] font-bold shadow-none"
          >
            Gán vào đơn
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLooking}
            aria-label={`Tạo yêu cầu hoàn (${txLabel})`}
            className="rounded-lg border-2 font-body text-[15px] font-bold shadow-none"
            onClick={(event) => onRefund(transaction, event.currentTarget)}
          >
            Tạo yêu cầu hoàn
          </Button>
        </form>
        <Button
          variant="text"
          disabled={isLooking}
          aria-label={`Bỏ qua giao dịch (${txLabel})`}
          className="px-2 text-[13.5px] font-semibold text-ink-muted no-underline hover:text-ink hover:underline"
          onClick={(event) => onIgnore(transaction, event.currentTarget)}
        >
          Bỏ qua giao dịch
        </Button>
      </div>
    </li>
  );
}
