import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppErrorBoundary } from './components/errors/AppErrorBoundary';
import { reloadOnChunkLoadError } from './lib/chunk-reload';
import { enableDevtoolsGuard } from './lib/devtools-guard';

// CSS (styles/index.css) được nối từ index.html để màn chờ tĩnh có style trước khi JS chạy.

// Tab cũ sau một lần deploy không tải được trang tải riêng: tự tải lại một lần để lấy bản mới.
reloadOnChunkLoadError();

// Chỉ bật ở production khi đã đặt VITE_DDT_MD5, trên máy có chuột (xem lib/devtools-guard.ts).
enableDevtoolsGuard();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Không tìm thấy phần tử #root trong index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
