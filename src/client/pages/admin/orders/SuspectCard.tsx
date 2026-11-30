import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import {
  isSimulatedSepayId,
  type SuspectMatch,
  type SuspectTransaction,
} from '@client/lib/admin/orders-board';
import { cn } from '@client/lib/utils';
import { formatVnd } from '@shared/money';
import { SimulatedChip } from './OrdersParts';
import {
  formatSepayTime,
  formatVnDateTime,
  otherSource,
  SUSPECT_SOURCE_LABELS,
  suspectReason,
} from './orders-view';

type SuspectAction = (suspect: SuspectTransaction, trigger: HTMLElement) => void;

interface SuspectCardProps {
  suspect: SuspectTransaction;
  onAccept: SuspectAction;
  onDismiss: SuspectAction;
}

interface FactRow {
  label: string;
  value: string;
  /** Nội dung chuyển khoản, mã tham chiếu: chữ đơn cách, để so từng ký tự. */
  isCode?: boolean;
}

interface FactsProps {
  title: string;
  rows: FactRow[];
  className?: string;
}

/** Một cột so sánh: nhãn bên trái, giá trị bên phải (chữ thuần, không link, không HTML). */
function Facts({ title, rows, className }: FactsProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5 rounded-xl border-2 p-3', className)}>
      <h4 className="m-0 text-[12.5px] font-extrabold tracking-[0.06em] text-ink-muted uppercase">
        {title}
      </h4>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="contents">
            <dt className="text-ink-muted">{row.label}</dt>
            <dd
              className={cn(
                'm-0 min-w-0 font-semibold break-words',
                row.isCode && 'font-mono text-[13px] font-normal',
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function suspectRows(suspect: SuspectTransaction): FactRow[] {
  return [
    { label: 'Số tiền', value: formatVnd(suspect.amount) },
    { label: 'Giờ ngân hàng', value: formatSepayTime(suspect.transactionDate) },
    { label: 'Nội dung', value: suspect.content || '(trống)', isCode: true },
    { label: 'Mã tham chiếu', value: suspect.referenceCode ?? '—', isCode: true },
    { label: 'Nguồn', value: SUSPECT_SOURCE_LABELS[suspect.source] },
    { label: 'Mã GD', value: `GD ${suspect.sepayId}` },
  ];
}

function matchRows(match: SuspectMatch, suspect: SuspectTransaction): FactRow[] {
  return [
    { label: 'Số tiền', value: formatVnd(match.amount) },
    {
      label: 'Giờ ngân hàng',
      value: match.transactionDate ? formatVnDateTime(match.transactionDate) : '—',
    },
    { label: 'Nội dung', value: match.content || '(trống)', isCode: true },
    { label: 'Mã tham chiếu', value: match.referenceCode ?? '—', isCode: true },
    { label: 'Nguồn', value: SUSPECT_SOURCE_LABELS[otherSource(suspect.source)] },
    { label: 'Mã GD', value: `GD ${match.sepayId}` },
    { label: 'Đơn', value: match.orderCode ?? 'không khớp đơn' },
  ];
}

/**
 * Một giao dịch nghi trùng (Phase 9, migration 013–014): đặt cạnh khoản đã ghi để admin so, rồi
 * "Bỏ qua (đúng là trùng)" (lựa chọn an toàn, nút đậm) hoặc "Ghi nhận (là khoản khác)".
 */
export function SuspectCard({ suspect, onAccept, onDismiss }: SuspectCardProps) {
  const label = `GD ${suspect.sepayId}`;
  const isSimulated =
    isSimulatedSepayId(suspect.sepayId) || isSimulatedSepayId(suspect.match?.sepayId ?? null);
  return (
    <li className="flex flex-col gap-3 rounded-2xl border-2 border-ink bg-paper-raised p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="m-0 text-base font-extrabold">
          {label} · <span className="font-display text-son-dark">{formatVnd(suspect.amount)}</span>
        </h3>
        {isSimulated && <SimulatedChip />}
        <span className="text-[13px] text-ink-muted">
          giữ lại lúc {formatVnDateTime(suspect.createdAt)}
        </span>
      </div>
      <p className="m-0 flex items-start gap-2 text-[13.5px] text-ink-soft">
        <Icon name="alert" className="mt-0.5 size-4 flex-none text-lua-dark" />
        {suspectReason(suspect)}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <Facts
          title="Khoản đang giữ lại"
          rows={suspectRows(suspect)}
          className="border-lua-dark bg-lua-bg/60"
        />
        {suspect.match ? (
          <Facts
            title="Khoản đã ghi"
            rows={matchRows(suspect.match, suspect)}
            className="border-line-dash bg-paper"
          />
        ) : (
          <div className="flex items-center justify-center rounded-xl border-2 border-dashed border-ink-faint p-3 text-center text-sm font-semibold text-ink-muted">
            Giao dịch đã ghi kia không còn
          </div>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button
          variant="outline"
          size="sm"
          aria-label={`Ghi nhận (là khoản khác) · ${label}`}
          className="rounded-lg border-2 font-body text-[14.5px] font-bold shadow-none"
          onClick={(event) => onAccept(suspect, event.currentTarget)}
        >
          Ghi nhận (là khoản khác)
        </Button>
        <Button
          variant="ink"
          size="sm"
          aria-label={`Bỏ qua (đúng là trùng) · ${label}`}
          className="rounded-lg font-body text-[14.5px] font-bold shadow-none"
          onClick={(event) => onDismiss(suspect, event.currentTarget)}
        >
          Bỏ qua (đúng là trùng)
        </Button>
      </div>
    </li>
  );
}
