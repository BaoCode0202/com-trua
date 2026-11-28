import { LoginDialogBody, type LoginCartSummary } from '@client/components/login/LoginDialogBody';
import {
  LOGIN_MODAL_SURFACE_CLASS,
  LOGIN_SHEET_SURFACE_CLASS,
} from '@client/components/login/login-surface';
import type { AuthErrorKind } from '@client/lib/auth-error';
import { cn } from '@client/lib/utils';
import { DarkFrame, KitchenSection, Specimen } from './Section';

// Ba trạng thái của hộp đăng nhập (DangNhap, DangNhapMobile), vẽ tĩnh: modal desktop và sheet
// mobile. Hộp thật mở ở trang chủ bằng nút "Đăng nhập" hoặc `/?login=1`.

interface LoginState {
  key: string;
  label: string;
  errorKind: AuthErrorKind | null;
  isRedirecting: boolean;
}

const STATES: readonly LoginState[] = [
  { key: 'default', label: 'Mặc định', errorKind: null, isRedirecting: false },
  { key: 'redirecting', label: 'Đang chuyển', errorKind: null, isRedirecting: true },
  { key: 'wrong', label: 'Sai tài khoản', errorKind: 'domain-not-allowed', isRedirecting: false },
];

// Giỏ mẫu của mockup; hộp thật chỉ hiện chip này khi có giỏ hàng (Phase 5).
const SAMPLE_CART: LoginCartSummary = { portionCount: 3, totalLabel: '124.000đ' };

function ignore(): void {}

export function LoginSection() {
  return (
    <KitchenSection id="login" title="Hộp đăng nhập" reference="DangNhap, DangNhapMobile">
      <div className="grid items-start gap-x-6 gap-y-7 xl:grid-cols-2">
        {STATES.map((state) => (
          <Specimen key={state.key} label={`${state.label} · modal desktop`}>
            <DarkFrame className="px-3 py-8">
              <div className={cn(LOGIN_MODAL_SURFACE_CLASS, 'w-[486px] max-w-full')}>
                <LoginDialogBody
                  errorKind={state.errorKind}
                  isRedirecting={state.isRedirecting}
                  cartSummary={SAMPLE_CART}
                  onContinue={ignore}
                  onClose={ignore}
                  idSuffix={`-modal-${state.key}`}
                />
              </div>
            </DarkFrame>
          </Specimen>
        ))}
      </div>
      <div className="grid items-start gap-x-6 gap-y-7 md:grid-cols-2">
        {STATES.map((state) => (
          <Specimen key={state.key} label={`${state.label} · sheet mobile`}>
            <DarkFrame className="mx-auto h-[640px] w-full max-w-[390px] items-end p-0">
              <div className={cn(LOGIN_SHEET_SURFACE_CLASS, 'w-full')}>
                <LoginDialogBody
                  errorKind={state.errorKind}
                  isRedirecting={state.isRedirecting}
                  cartSummary={SAMPLE_CART}
                  onContinue={ignore}
                  onClose={ignore}
                  idSuffix={`-sheet-${state.key}`}
                />
              </div>
            </DarkFrame>
          </Specimen>
        ))}
      </div>
    </KitchenSection>
  );
}
