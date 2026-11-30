import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PageShell } from '@client/components/layout/PageShell';
import { buttonVariants } from '@client/components/ui/button-variants';
import { Icon } from '@client/components/ui/icon';
import { useDocumentTitle } from '@client/hooks/useDocumentTitle';
import { HOME_PATH } from '@client/lib/login-intent';

// Chính sách quyền riêng tư (Google bắt buộc có link này mới cho "Publish app" màn đăng nhập).
// Công khai, không cần đăng nhập. Nội dung phải khớp với những gì app thật sự làm: đổi luồng dữ
// liệu (thêm dịch vụ, thêm trường) thì sửa trang này. Đường dẫn: PRIVACY_PATH (lib/privacy.ts).

const LAST_UPDATED = '30/11/2026';

interface SectionProps {
  title: string;
  children: ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 font-display text-xl font-extrabold sm:text-[22px]">{title}</h2>
      <div className="flex flex-col gap-2 text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_ul]:m-0 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:p-0">
        {children}
      </div>
    </section>
  );
}

export function PrivacyPage() {
  useDocumentTitle('Quyền riêng tư · Cơm Trưa nhà mình');

  return (
    <PageShell>
      <main className="mx-auto flex w-full max-w-[1240px] flex-1 justify-center px-4 py-8 sm:px-6 sm:py-14">
        <article
          aria-labelledby="privacy-title"
          className="flex w-full max-w-[760px] flex-col gap-6 rounded-5xl border-[2.5px] border-ink bg-paper-raised px-5 py-7 shadow-xl sm:rounded-6xl sm:px-10 sm:py-10 sm:shadow-2xl"
        >
          <header className="flex flex-col gap-2">
            <span className="-rotate-1 self-start font-hand text-[22px] leading-none text-son">
              Nói rõ cho yên tâm
            </span>
            <h1
              id="privacy-title"
              className="m-0 font-display text-[30px] leading-[1.1] font-extrabold sm:text-[40px]"
            >
              Chính sách quyền riêng tư
            </h1>
            <p className="m-0 text-ink-soft">
              Cơm Trưa nhà mình là công cụ nội bộ để nhân viên Ticketbox đặt cơm trưa và chuyển
              khoản trả tiền. Trang này nói rõ app lấy những thông tin gì của bạn, dùng để làm gì và
              ai xem được.
            </p>
          </header>

          <Section title="App lấy những thông tin gì">
            <ul>
              <li>
                Khi đăng nhập bằng Google: <strong>email</strong> và <strong>họ tên</strong>. App
                chỉ nhận tài khoản @ticketbox.vn, không bao giờ biết mật khẩu Google và không đọc dữ
                liệu nào khác trong tài khoản Google của bạn.
              </li>
              <li>Đơn đặt cơm: món, số suất, ghi chú, số tiền và thời gian đặt.</li>
              <li>
                Khi bạn chuyển khoản trả tiền: ngân hàng báo về qua dịch vụ SePay số tiền, nội dung
                chuyển khoản (ngân hàng có thể tự thêm tên người chuyển vào đây), mã tham chiếu và
                thời gian giao dịch.
              </li>
              <li>
                Tài khoản nhận hoàn tiền nếu bạn tự điền: ngân hàng, số tài khoản, tên chủ tài
                khoản.
              </li>
            </ul>
          </Section>

          <Section title="Dùng để làm gì">
            <ul>
              <li>Cho bạn đăng nhập và xem lại đơn của mình.</li>
              <li>Xác nhận bạn đã trả tiền cho đúng đơn.</li>
              <li>Gửi danh sách món cho quán và phát cơm đúng người.</li>
              <li>Hoàn tiền khi đơn bị hủy, chuyển thừa hoặc chuyển trùng.</li>
            </ul>
            <p className="m-0">
              App không dùng thông tin của bạn để quảng cáo, không bán và không đưa cho ai ngoài các
              dịch vụ giúp app chạy được kể ở dưới.
            </p>
          </Section>

          <Section title="Ai xem được">
            <ul>
              <li>Bạn xem được đơn và tài khoản nhận hoàn tiền của chính mình.</li>
              <li>
                Người quản trị app xem được mọi đơn, giao dịch và tài khoản nhận hoàn tiền, để đặt
                cơm với quán và chuyển hoàn tiền.
              </li>
            </ul>
          </Section>

          <Section title="Lưu ở đâu">
            <ul>
              <li>Supabase: cơ sở dữ liệu và đăng nhập (máy chủ ở Singapore).</li>
              <li>Cloudflare: chạy app.</li>
              <li>Google: đăng nhập bằng tài khoản công ty.</li>
              <li>
                Google Sheets: bản sao lưu mỗi đêm của đơn, giao dịch và khoản hoàn (số tài khoản
                nhận hoàn chỉ còn 4 số cuối), nằm trong Google Drive của người quản trị app và chỉ
                người quản trị xem được.
              </li>
              <li>SePay: nhận thông báo giao dịch từ ngân hàng của quán.</li>
              <li>
                VietQR: tạo ảnh mã QR từ số tài khoản của quán, số tiền và mã đơn. Ảnh QR không chứa
                thông tin cá nhân của bạn.
              </li>
            </ul>
            <p className="m-0">
              Trình duyệt của bạn giữ phiên đăng nhập và mâm đang chọn để lần sau không phải làm
              lại. App không dùng cookie theo dõi hay công cụ quảng cáo nào.
            </p>
          </Section>

          <Section title="Muốn xem hoặc xoá dữ liệu của mình">
            <p className="m-0">
              Bạn xem đơn của mình ở trang "Đơn của tôi" và sửa tài khoản nhận hoàn tiền ngay trong
              app. Muốn xoá tài khoản và dữ liệu, hoặc có câu hỏi về trang này, bạn nhắn người quản
              trị app qua kênh chat nội bộ của công ty.
            </p>
          </Section>

          <footer className="flex flex-col gap-4 border-t-2 border-dashed border-ink/25 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="m-0 text-sm text-ink-muted">Cập nhật lần cuối: {LAST_UPDATED}</p>
            <Link to={HOME_PATH} className={buttonVariants({ variant: 'outline', size: 'md' })}>
              <Icon name="arrowLeft" strokeWidth={2.4} className="size-[18px]" />
              Về mâm hôm nay
            </Link>
          </footer>
        </article>
      </main>
    </PageShell>
  );
}
