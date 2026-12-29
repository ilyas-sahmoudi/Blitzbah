import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En local, /api est envoyé au serveur des comptes (wrangler dev, port 8787).
const proxy = { '/api': { target: 'http://127.0.0.1:8787', ws: true } };

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  server: { proxy, fs: { allow: ['..'] } },   // ../shared : règles communes avec le serveur
  preview: { proxy },
});
