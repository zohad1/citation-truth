import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Also in vercel.json. Anthropic is only asked when a visitor brings a key. */
const headers = {
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.anthropic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
const proxy = { '/api': process.env.API_URL ?? 'http://127.0.0.1:3001' };

export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0 },
  server: { proxy },
  preview: { headers, proxy },
});
