import { defineConfig, devices } from '@playwright/test';
import {
  BASE_URL,
  E2E_PORT,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './e2e/fixtures/constants.ts';

// E2E (PLAN mục 18, Phase 10; Baro chọn cách A): chạy trên bản build production phục vụ tại máy,
// có CSP thật từ public/_headers. Supabase, Worker, Realtime và ảnh VietQR đều giả (e2e/fixtures),
// không cần Docker hay mạng. Không retry: test chập chờn phải sửa, không được che đi.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: BASE_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 }, hasTouch: true },
    },
  ],
  webServer: {
    command: `npx vite build --config e2e/vite.config.ts && node e2e/server/serve.ts dist-e2e ${E2E_PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: 'ignore',
    stderr: 'pipe',
    env: {
      VITE_SUPABASE_URL: SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
      // Tắt chặn DevTools dù .env.local có đặt (Playwright dùng giao thức DevTools).
      VITE_DDT_MD5: '',
    },
  },
});
