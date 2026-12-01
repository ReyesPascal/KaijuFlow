// PROTOTYPE, throwaway. Dev server for the 5 settings UI directions.
// POST /__feedback saves the owner's rating cards to feedback.json next to this file.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

const feedbackFile = path.resolve(__dirname, 'feedback.json');

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'feedback-store',
      configureServer(server) {
        server.middlewares.use('/__feedback', (req, res) => {
          if (req.method === 'GET') {
            res.setHeader('content-type', 'application/json');
            res.end(fs.existsSync(feedbackFile) ? fs.readFileSync(feedbackFile) : '{}');
            return;
          }
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            const all = fs.existsSync(feedbackFile) ? JSON.parse(fs.readFileSync(feedbackFile, 'utf8')) : {};
            const { direction, card } = JSON.parse(body);
            all[direction] = { ...card, savedAt: new Date().toISOString() };
            fs.writeFileSync(feedbackFile, JSON.stringify(all, null, 2));
            res.setHeader('content-type', 'application/json');
            res.end(JSON.stringify({ ok: true }));
          });
        });
      },
    },
  ],
});
