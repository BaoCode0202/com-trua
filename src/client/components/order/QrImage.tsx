import { useState } from 'react';
import { BatMenLam } from '@client/components/brand/BatMenLam';
import { LoadingDots } from '@client/components/loading/LoadingDots';
import { Button } from '@client/components/ui/button';
import { Icon } from '@client/components/ui/icon';
import { cn } from '@client/lib/utils';

interface QrImageProps {
  url: string;
  alt: string;
}

type LoadState = 'loading' | 'loaded' | 'error';

/** Lớp nhấp nháy trong lúc chờ ảnh VietQR (TrangThaiTai "Đang tạo mã QR…"). */
function QrShimmer() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="skeleton-shimmer absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-lg [--skeleton-light:var(--color-paper-raised)]"
    >
      <BatMenLam steaming detail="plain" className="size-16 sm:size-24" />
      <span className="flex items-end gap-0.5 font-hand text-lg leading-none text-ink-soft sm:text-[22px]">
        Đang tạo mã QR
        <LoadingDots />
      </span>
    </div>
  );
}

/**
 * Ảnh QR từ VietQR: nhấp nháy khi đang tải, lỗi thì báo và cho thử lại (vẫn còn thông tin
 * chuyển khoản tay bên cạnh). Đổi số tiền là đổi `url`: nơi dùng đặt `key={url}` để tải lại từ đầu.
 */
export function QrImage({ url, alt }: QrImageProps) {
  const [state, setState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);

  if (state === 'error') {
    return (
      <div
        role="alert"
        className="flex size-full flex-col items-center justify-center gap-2 text-center"
      >
        <Icon name="alert" className="size-7 text-son" />
        <p className="m-0 text-[13.5px] leading-snug font-semibold text-ink-soft">
          Chưa tải được mã QR. Bạn chuyển khoản tay theo thông tin bên dưới nhé.
        </p>
        <Button
          variant="text"
          onClick={() => {
            setAttempt((count) => count + 1);
            setState('loading');
          }}
          className="text-sm"
        >
          Thử lại
        </Button>
      </div>
    );
  }
  return (
    <div className="relative size-full">
      <img
        key={attempt}
        src={url}
        // img.vietqr.io không cần biết khách đang ở trang nào của app.
        referrerPolicy="no-referrer"
        alt={alt}
        width={264}
        height={264}
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
        className={cn('block size-full object-contain', state === 'loading' && 'opacity-0')}
      />
      {state === 'loading' && <QrShimmer />}
    </div>
  );
}
