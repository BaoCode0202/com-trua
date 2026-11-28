import { ToastCard } from '@client/components/toast/ToastCard';
import { Button } from '@client/components/ui/button';
import type { IconName } from '@client/components/ui/icon';
import { dismissToast, showToast } from '@client/lib/toast';
import type { ToastKind } from '@client/lib/toast-kinds';
import { KitchenSection, Specimen } from './Section';

interface ToastSample {
  kind: ToastKind;
  title: string;
  description: string;
  icon?: IconName;
  actionLabel?: string;
}

// Tám toast mẫu, đúng nội dung và thứ tự trong mockup ThongBao.
const SAMPLES: readonly ToastSample[] = [
  {
    kind: 'success',
    title: 'Đã nhận tiền, ngon lành!',
    description: 'Đơn CMA7K2Q9 đã thanh toán đủ 124.000đ.',
    actionLabel: 'Xem đơn',
  },
  {
    kind: 'info',
    title: 'Đã thêm Gà rang gừng vào mâm',
    description: 'Mâm của bạn giờ có 3 suất.',
    actionLabel: 'Hoàn tác',
  },
  {
    kind: 'success',
    icon: 'bowl',
    title: 'Cơm về tới văn phòng rồi!',
    description: 'Ra lấy cơm thôi, kẻo nguội mất.',
  },
  {
    kind: 'warning',
    icon: 'clock',
    title: 'Còn 15 phút là chốt mâm',
    description: 'Chưa chọn món thì nhanh tay nhé!',
  },
  {
    kind: 'warning',
    title: 'Mới nhận 100.000đ',
    description: 'Còn thiếu 24.000đ, chuyển thêm với cùng nội dung nhé.',
  },
  { kind: 'neutral', title: 'Đã chốt mâm hôm nay', description: 'Hẹn bạn ngày mai nhé!' },
  {
    kind: 'error',
    title: 'Cá kho riềng vừa hết suất',
    description: 'Món này đã được bỏ khỏi mâm của bạn.',
  },
  {
    kind: 'error',
    icon: 'wifiOff',
    title: 'Mất kết nối mạng',
    description: 'Đang thử kết nối lại…',
    actionLabel: 'Thử lại',
  },
];

const KIND_LABEL: Readonly<Record<ToastKind, string>> = {
  success: 'Thành công · 4 giây',
  info: 'Thông tin · 4 giây',
  warning: 'Chú ý · 6 giây',
  neutral: 'Trung tính · 4 giây',
  error: 'Lỗi · giữ tới khi đóng',
};

// Bản xem trước tĩnh không cần làm gì khi bấm.
function ignore(): void {}

function fireToast(sample: ToastSample): void {
  showToast({
    kind: sample.kind,
    title: sample.title,
    description: sample.description,
    icon: sample.icon,
    action: sample.actionLabel ? { label: sample.actionLabel, onClick: ignore } : undefined,
  });
}

function firstSampleOf(kind: ToastKind): ToastSample {
  return SAMPLES.find((sample) => sample.kind === kind) ?? SAMPLES[0];
}

export function ToastSection() {
  return (
    <KitchenSection id="toast" title="Toast" reference="ThongBao.dc.html">
      <ul className="m-0 grid list-none items-start gap-x-6 gap-y-[22px] p-0 pr-1 md:grid-cols-2 lg:grid-cols-3">
        {SAMPLES.map((sample) => (
          <li key={sample.title}>
            <ToastCard
              kind={sample.kind}
              title={sample.title}
              description={sample.description}
              icon={sample.icon}
              action={
                sample.actionLabel ? { label: sample.actionLabel, onClick: ignore } : undefined
              }
              onClose={ignore}
            />
          </li>
        ))}
      </ul>
      <Specimen label="Hiện toast thật (trên phải ở desktop, trên giữa ở mobile, tối đa 3 cái)">
        <div className="flex flex-wrap items-center gap-2.5">
          {(Object.keys(KIND_LABEL) as ToastKind[]).map((kind) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              onClick={() => fireToast(firstSampleOf(kind))}
            >
              {KIND_LABEL[kind]}
            </Button>
          ))}
          <Button variant="text" onClick={() => dismissToast()}>
            Đóng hết
          </Button>
        </div>
      </Specimen>
    </KitchenSection>
  );
}
