import { defineConfig } from 'vite-plus';

// Format, Lint und Typecheck für das ganze Monorepo (apps/web UND apps/server):
// Vite+ liest `fmt` und `lint` immer aus der Workspace-Wurzel. Paket-spezifische
// Regeln gehören in `overrides`, nicht in apps/*/vite.config.ts.
export default defineConfig({
  fmt: {
    singleQuote: true,
    printWidth: 100,
  },
  lint: {
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: { typeAware: true, typeCheck: true },
    rules: {
      // Tests importieren aus 'vite-plus/test', nicht aus 'vitest'.
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['apps/web/**'],
        plugins: ['react'],
      },
      {
        files: ['**/*.test.ts', '**/*.test.tsx'],
        plugins: ['vitest'],
      },
    ],
  },
});
