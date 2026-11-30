import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Bản build riêng cho E2E: chỉ phần web (không có plugin Cloudflare, nên không đụng tới
// .wrangler/deploy/config.json mà `wrangler deploy` đọc), ra thư mục dist-e2e, kèm _headers thật.
// Biến VITE_* do playwright.config.ts truyền vào (Supabase giả, key giả).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  build: { outDir: 'dist-e2e', emptyOutDir: true },
});
