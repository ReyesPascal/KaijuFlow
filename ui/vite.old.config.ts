/**
 * The old settings app (upstream's), kept at /old/ while the new app is built page by page (#323, #324).
 * Built after vite.config.ts into dist/old/, on its own Tailwind 3 (the `tailwindcss-v3` alias) through PostCSS,
 * so the new app's Tailwind 4 never sees it. Deleted with the old app in #323's "Retire the old UI" ticket.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind3 from 'tailwindcss-v3';
import autoprefixer from 'autoprefixer';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };

const here = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: here,
  publicDir: false,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
  css: {
    postcss: { plugins: [tailwind3({ config: here + 'tailwind.config.js' }), autoprefixer()] },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    assetsDir: 'old/assets',
    chunkSizeWarningLimit: 700,
    rollupOptions: { input: here + 'old/index.html' },
  },
});
