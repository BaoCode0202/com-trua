import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, useSyncExternalStore } from 'react';
import { RouterProvider } from 'react-router';
import { LazyBoundary } from '@client/components/LazyBoundary';
import { BootGate } from '@client/components/loading/BootGate';
import { SessionProvider } from '@client/components/SessionProvider';
import { router } from '@client/routes/router';

const queryClient = new QueryClient();

// Toaster (sonner) tải riêng, không nằm trong bundle trang chủ; showToast chờ nó gắn xong mới hiện.
const Toaster = lazy(async () => {
  const module = await import('@client/components/ui/sonner');
  return { default: module.Toaster };
});

function subscribeToRouter(onChange: () => void): () => void {
  return router.subscribe(onChange);
}

// Router tự khởi động từ lúc được tạo; trang lazy (admin) cần tải mã xong mới vẽ được.
function isRouterInitialized(): boolean {
  return router.state.initialized;
}

function AppRoutes() {
  const isRouterReady = useSyncExternalStore(subscribeToRouter, isRouterInitialized);

  return (
    <BootGate isAppReady={isRouterReady}>
      <RouterProvider router={router} />
    </BootGate>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <AppRoutes />
        <LazyBoundary name="Toaster">
          <Suspense fallback={null}>
            <Toaster />
          </Suspense>
        </LazyBoundary>
      </SessionProvider>
    </QueryClientProvider>
  );
}
