/// <reference types="vite/client" />

// Biến build của FE (PLAN mục 7). Vite nhúng vào bundle lúc build.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_DDT_MD5?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
