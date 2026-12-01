/**
 * KaijuFlow's settings app (spec #323): React 19, Tailwind 4, built into dist/.
 * The old app is built after it into dist/old/ (vite.old.config.ts) and served at /old/ until it is retired.
 * Dev server on port 3000, proxying the API, health and manifest-key routes to the backend on 1337.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src/app', import.meta.url)) },
  },
  // PostCSS is the old app's (Tailwind 3); none here.
  css: { postcss: { plugins: [] } },
  server: {
    port: 3000,
    proxy: {
      '/api': 'http://localhost:1337',
      '/health': 'http://localhost:1337',
      '^/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}': 'http://localhost:1337',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
