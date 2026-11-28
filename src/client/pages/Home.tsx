import { CartBar } from '@client/components/home/CartBar';
import { CartPanel } from '@client/components/home/CartPanel';
import { HomeHero } from '@client/components/home/HomeHero';
import { MenuSection } from '@client/components/home/MenuSection';
import { PendingOrderDialog } from '@client/components/home/PendingOrderDialog';
import { SoldOutDialog } from '@client/components/home/SoldOutDialog';
import { useHomePage, type HomePageModel } from '@client/components/home/useHomePage';
import { PageShell } from '@client/components/layout/PageShell';
import { useAccountName } from '@client/hooks/useAccountName';
import { useProfile } from '@client/hooks/useProfile';
import { useSession } from '@client/hooks/useSession';
import { getGivenName } from '@client/lib/person-name';

const EVERYONE = 'Cả nhà';

function cartProps(model: HomePageModel) {
  return {
    phase: model.phase,
    menu: model.menu,
    settings: model.settings,
    cart: model.cart,
    isSubmitting: model.checkout.isSubmitting,
    onSubmit: model.checkout.submit,
  };
}

function CheckoutDialogs({ checkout, cart }: Pick<HomePageModel, 'checkout' | 'cart'>) {
  const { dialog, closeDialog, submit } = checkout;
  return (
    <>
      <SoldOutDialog
        soldOut={dialog?.kind === 'sold-out' ? dialog : null}
        cart={cart}
        onClose={closeDialog}
        onOrderAgain={() => {
          closeDialog();
          submit();
        }}
      />
      <PendingOrderDialog open={dialog?.kind === 'pending-order'} onClose={closeDialog} />
    </>
  );
}

/**
 * Trang "Mâm hôm nay" (PLAN mục 15.2, mockup NinhBinh và NinhBinhMobile): ai cũng xem và chọn món
 * được; bấm "Đặt cơm thôi!" khi chưa đăng nhập thì mở hộp đăng nhập, đăng nhập xong tự đặt.
 */
export function HomePage() {
  const { status, session } = useSession();
  const profile = useProfile(session?.user.id);
  const accountName = useAccountName();
  const model = useHomePage();
  const { phase, menu, settings, items, isDesktop } = model;

  const isSignedIn = status === 'signed-in';
  // Lời chào gọi tên (từ đầu của họ tên, PLAN mục 14.5); chưa có tên thì chào chung "Cả nhà".
  const greetingName = (isSignedIn && getGivenName(accountName)) || EVERYONE;
  const hasMenuToOrder = menu !== null && (phase === 'open' || phase === 'closed');

  return (
    <PageShell>
      <main className="flex flex-1 flex-col">
        <HomeHero
          greetingName={greetingName}
          phase={phase}
          menu={menu}
          settings={settings}
          itemCount={items.length}
          now={model.now}
          isSignedIn={isSignedIn}
          isAdmin={isSignedIn && profile.data?.role === 'admin'}
        />
        <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-start gap-9 px-4 pt-4 pb-6 sm:px-6 sm:pt-11 lg:pb-[72px]">
          <MenuSection
            className="flex-[999_1_560px]"
            layout={model.isWide ? 'card' : 'row'}
            phase={phase}
            settings={settings}
            items={items}
            lines={model.cart.lines}
            actions={model.actions}
            isLoading={model.isLoading}
            error={model.error}
            onRetry={model.retry}
            isRetrying={model.isRetrying}
          />
          {isDesktop && (model.isLoading || hasMenuToOrder) && <CartPanel {...cartProps(model)} />}
        </div>
        {!isDesktop && hasMenuToOrder && (
          <CartBar {...cartProps(model)} items={items} onQtyChange={model.actions.setQty} />
        )}
      </main>
      <CheckoutDialogs checkout={model.checkout} cart={model.cart} />
    </PageShell>
  );
}
