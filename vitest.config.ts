import { defineConfig } from 'vitest/config';

// Tách khỏi vite.config.ts để test không khởi động plugin Cloudflare.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
