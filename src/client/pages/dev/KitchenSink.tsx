import { DoPaperBg } from '@client/components/brand/DoPaperBg';
import { NuiFooter } from '@client/components/brand/NuiFooter';
import { BrandSection } from './kitchen-sink/BrandSection';
import { ControlsSection } from './kitchen-sink/ControlsSection';
import { DialogSection } from './kitchen-sink/DialogSection';
import { LoadingSection } from './kitchen-sink/LoadingSection';
import { LoginSection } from './kitchen-sink/LoginSection';
import { TokensSection } from './kitchen-sink/TokensSection';
import { ToastSection } from './kitchen-sink/ToastSection';

const SECTION_LINKS = [
  { href: '#tokens', label: 'Token' },
  { href: '#brand', label: 'Trang trí' },
  { href: '#controls', label: 'Cơ bản' },
  { href: '#toast', label: 'Toast' },
  { href: '#dialog', label: 'Hộp thoại' },
  { href: '#loading', label: 'Đang tải' },
  { href: '#login', label: 'Đăng nhập' },
] as const;

/**
 * /dev/kitchen-sink: toàn bộ design system "Mâm cơm Ninh Bình" trên một trang, để so với mockup
 * trong docs/design (ThongBao, TrangThaiTai, TaiTrang, DangNhap). Route chỉ tồn tại ở DEV.
 */
export function KitchenSinkPage() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <DoPaperBg />
      <main className="relative mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-11 px-4 py-8 sm:px-8 sm:py-14 lg:px-16">
        <header className="flex flex-col gap-4">
          <div>
            <span className="inline-block -rotate-3 font-hand text-[26px] leading-none text-son">
              kitchen sink
            </span>
            <h1 className="m-0 font-display text-(length:--type-display) leading-[1.1] font-extrabold">
              Mâm cơm Ninh Bình
            </h1>
          </div>
          <nav aria-label="Các mục của trang" className="flex flex-wrap gap-2">
            {SECTION_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex h-11 items-center rounded-full border-2 border-ink bg-paper-raised px-4 text-[15px] font-bold text-ink no-underline shadow-sm hover:bg-paper-deep"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </header>
        <TokensSection />
        <BrandSection />
        <ControlsSection />
        <ToastSection />
        <DialogSection />
        <LoadingSection />
        <LoginSection />
      </main>
      <NuiFooter />
    </div>
  );
}
