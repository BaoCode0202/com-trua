import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// Biến Vite nhúng vào bundle lúc build (PLAN mục 7). Thiếu thì dừng build thay vì ra một app hỏng.
const REQUIRED_BUILD_VARS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'] as const;

function assertBuildVars(mode: string): void {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const missing = REQUIRED_BUILD_VARS.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Thiếu biến build: ${missing.join(', ')}. ` +
        'Local: điền .env.local (xem .env.example). ' +
        'Production: Workers Builds › Settings › Build › Build variables and secrets.',
    );
  }
}

// Alias @client, @worker, @shared lấy từ `paths` trong tsconfig.*.json.
export default defineConfig(({ command, mode }) => {
  if (command === 'build') assertBuildVars(mode);

  return {
    plugins: [react(), tailwindcss(), cloudflare()],
    resolve: { tsconfigPaths: true },
  };
});
