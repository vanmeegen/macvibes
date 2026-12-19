import workersLint from '@cloudflare/oxlint-config/vite-plus';
import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite-plus';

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
  fmt: {
    singleQuote: true,
    printWidth: 100,
    ignorePatterns: ['drizzle/**'],
  },
  lint: {
    extends: [workersLint],
    env: workersLint.env,
    ignorePatterns: [...workersLint.ignorePatterns, 'drizzle/**'],
    options: { typeAware: true, typeCheck: true },
    overrides: [
      {
        // `import * as entrypoint` lässt defineConfig die Worker-Typen ableiten.
        files: ['cloudflare.config.ts'],
        rules: { 'import/no-namespace': 'off' },
      },
      {
        // Fehler werden geloggt (Workers Logs bzw. Browser-Konsole), nie verschluckt.
        files: ['src/**', 'worker/**', 'scripts/**'],
        rules: { 'no-console': ['error', { allow: ['log', 'warn', 'error'] }] },
      },
    ],
  },
});
