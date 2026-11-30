import { BrandMark, BrandWordmark } from '@client/components/brand/BrandLogo';
import { DoPaperBg } from '@client/components/brand/DoPaperBg';
import { Button } from '@client/components/ui/button';
import { buttonVariants } from '@client/components/ui/button-variants';

function reloadPage(): void {
  window.location.reload();
}

/**
 * Màn lỗi toàn trang: "Tải lại" và "Về mâm hôm nay". Không dùng header, router hay dữ liệu của app
 * để tự đứng được ở mọi chỗ: màn lỗi của router (RouteErrorScreen) và lỗi ngoài router
 * (AppErrorBoundary). Link về trang chủ là thẻ <a> thường vì có thể không có router.
 */
export function ErrorScreen() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-10 text-ink">
      <DoPaperBg />
      <main
        aria-labelledby="error-screen-title"
        className="relative flex w-full max-w-[460px] flex-col items-center gap-4 rounded-4xl border-[2.5px] border-ink bg-paper-raised px-6 py-8 text-center shadow-lg"
      >
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <BrandWordmark />
        </div>
        <h1
          id="error-screen-title"
          className="m-0 font-display text-[28px] leading-tight font-extrabold"
        >
          Ối, trang chưa dọn ra được
        </h1>
        <p className="m-0 text-ink-soft">
          Có thể app vừa được cập nhật hoặc mạng đang chập chờn. Bạn tải lại trang giúp mình nhé.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button variant="primary" size="md" onClick={reloadPage}>
            Tải lại
          </Button>
          <a href="/" className={buttonVariants({ variant: 'outline', size: 'md' })}>
            Về mâm hôm nay
          </a>
        </div>
      </main>
    </div>
  );
}
