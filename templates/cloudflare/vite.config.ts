import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Das Cloudflare-Plugin startet den Worker (worker/index.ts) samt lokaler
  // D1-Datenbank in workerd — Frontend und /graphql auf EINEM Port.
  plugins: [react(), cloudflare()],
  server: {
    // macvibes-Kontrakt: die Plattform setzt PORT für die Preview (Fallback 5173).
    port: Number(process.env.PORT ?? 5173),
    strictPort: true,
    host: true,
  },
});
