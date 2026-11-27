import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Alias @client, @worker, @shared lấy từ `paths` trong tsconfig.*.json.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  resolve: { tsconfigPaths: true },
});
