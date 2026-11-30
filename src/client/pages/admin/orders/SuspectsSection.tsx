import type { RefObject } from 'react';
import { useAcceptSuspect, useDismissSuspect } from '@client/hooks/admin/useAdminOrders';
import { isSimulatedSepayId, type SuspectTransaction } from '@client/lib/admin/orders-board';
import { showToast } from '@client/lib/toast';
import { acceptSuspectBodySchema, dismissSuspectBodySchema } from '@shared/admin-operations';
import { formatVnd } from '@shared/money';
import { acceptSuspectToast } from './orders-view';
import { ReasonDialog, type ReasonCopy } from './ReasonDialog';
import { SuspectCard } from './SuspectCard';
import { useRowDialog, type RowDialog } from './useRowDialog';

interface SuspectsSectionProps {
  suspects: SuspectTransaction[];
  fallbackRef: RefObject<HTMLElement | null>;
}

const SECTION_TITLE_ID = 'suspects-title';
const idOf = (suspect: SuspectTransaction) => suspect.sepayId;

/**
 * "Ghi nhận (là khoản khác)": ghi nhầm là cộng tiền hai lần, nên phải ghi lý do (server lưu lý do
 * và người bấm, Phase 10).
 */
function acceptCopy(suspect: SuspectTransaction): ReasonCopy {
  const label = `GD ${suspect.sepayId}`;
  const simulatedNote = isSimulatedSepayId(suspect.sepayId)
    ? ' Đây là giao dịch giả lập: ghi nhận chỉ để thử, không có tiền thật.'
    : '';
  return {
    icon: 'alert',
    tone: 'lua',
    title: `Ghi nhận ${label} · ${formatVnd(suspect.amount)} là khoản khác?`,
    description: `Chỉ ghi nhận khi chắc chắn đây là một lần chuyển riêng, VD app ngân hàng hiện hai khoản. Ghi nhận xong, khoản này được tính như tiền mới về và có thể khớp vào đơn; không hoàn tác được.${simulatedNote}`,
    noteLabel: 'Lý do ghi nhận',
    placeholder: 'VD: app ngân hàng có 2 khoản riêng, cùng số tiền',
    submitLabel: 'Ghi nhận',
    errorTitle: `Chưa ghi nhận được ${label}`,
    isSimulated: isSimulatedSepayId(suspect.sepayId),
  };
}

function dismissCopy(suspect: SuspectTransaction): ReasonCopy {
  const label = `GD ${suspect.sepayId}`;
  return {
    icon: 'archive',
    tone: 'ink',
    title: `Bỏ qua ${label} · ${formatVnd(suspect.amount)}?`,
    description:
      'Khoản này đúng là trùng với khoản đã ghi nên app không ghi thêm. Nó vẫn được giữ trong hệ thống để đối soát sau.',
    noteLabel: 'Lý do bỏ qua',
    placeholder: suspect.match
      ? `VD: trùng với GD ${suspect.match.sepayId}, ngân hàng chỉ có 1 khoản`
      : 'VD: trùng với khoản đã ghi, ngân hàng chỉ có 1 khoản',
    submitLabel: 'Bỏ qua',
    errorTitle: `Chưa bỏ qua được ${label}`,
    isSimulated: isSimulatedSepayId(suspect.sepayId),
  };
}

function AcceptSuspectDialog({ dialog }: { dialog: RowDialog<SuspectTransaction> }) {
  const accept = useAcceptSuspect();
  return (
    <ReasonDialog
      dialog={dialog}
      keyOf={idOf}
      copyOf={acceptCopy}
      schema={acceptSuspectBodySchema}
      isPending={accept.isPending}
      onSubmit={async (suspect, note) => {
        const { result } = await accept.mutateAsync({ sepayId: suspect.sepayId, note });
        showToast(acceptSuspectToast(result, suspect.sepayId));
      }}
    />
  );
}

function DismissSuspectDialog({ dialog }: { dialog: RowDialog<SuspectTransaction> }) {
  const dismiss = useDismissSuspect();
  return (
    <ReasonDialog
      dialog={dialog}
      keyOf={idOf}
      copyOf={dismissCopy}
      schema={dismissSuspectBodySchema}
      isPending={dismiss.isPending}
      onSubmit={async (suspect, note) => {
        await dismiss.mutateAsync({ sepayId: suspect.sepayId, note });
        showToast({
          kind: 'neutral',
          icon: 'archive',
          title: `Đã bỏ qua GD ${suspect.sepayId}`,
          description: 'Đánh dấu là trùng, không ghi thêm tiền.',
        });
      }}
    />
  );
}

/**
 * "Nghi trùng · cần kiểm tra" ở đầu tab Giao dịch chưa khớp: giao dịch app chưa ghi vì giống một
 * khoản đã ghi từ nguồn kia (webhook ↔ đối soát). Chỉ hiện khi có. Cả hai lựa chọn đều cần lý do.
 */
export function SuspectsSection({ suspects, fallbackRef }: SuspectsSectionProps) {
  const options = { fallbackRef, items: suspects, idOf };
  const acceptDialog = useRowDialog(options);
  const dismissDialog = useRowDialog(options);

  return (
    <>
      {suspects.length > 0 && (
        <section
          aria-labelledby={SECTION_TITLE_ID}
          className="flex flex-col gap-3 border-b-2 border-ink bg-lua-bg/40 px-3.5 py-4 sm:px-[18px]"
        >
          <h2
            id={SECTION_TITLE_ID}
            className="m-0 flex items-center gap-2 font-display text-lg leading-tight font-extrabold"
          >
            Nghi trùng · cần kiểm tra ({suspects.length})
          </h2>
          <p className="m-0 text-[13.5px] text-ink-soft">
            So hai cột rồi chọn: đúng là trùng thì bỏ qua; chắc chắn là hai lần chuyển thì ghi nhận.
            Cả hai đều cần ghi lý do.
          </p>
          <ul aria-label="Giao dịch nghi trùng" className="m-0 flex list-none flex-col gap-3 p-0">
            {suspects.map((suspect) => (
              <SuspectCard
                key={suspect.sepayId}
                suspect={suspect}
                onAccept={acceptDialog.openFor}
                onDismiss={dismissDialog.openFor}
              />
            ))}
          </ul>
        </section>
      )}
      <AcceptSuspectDialog dialog={acceptDialog} />
      <DismissSuspectDialog dialog={dismissDialog} />
    </>
  );
}
