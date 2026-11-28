import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { RouterProvider } from 'react-router';
import { BootGate } from '@client/components/loading/BootGate';
import { SessionProvider } from '@client/components/SessionProvider';
import { Toaster } from '@client/components/ui/sonner';
import { router } from '@client/routes/router';

const queryClient = new QueryClient();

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
        <Toaster />
      </SessionProvider>
    </QueryClientProvider>
  );
}
