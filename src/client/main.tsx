import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { reloadOnChunkLoadError } from './lib/chunk-reload';

// CSS (styles/index.css) được nối từ index.html để màn chờ tĩnh có style trước khi JS chạy.

// Tab cũ sau một lần deploy không tải được trang tải riêng: tự tải lại một lần để lấy bản mới.
reloadOnChunkLoadError();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Không tìm thấy phần tử #root trong index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
