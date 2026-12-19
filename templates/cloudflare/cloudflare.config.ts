import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

// Cloudflare-Konfiguration: ein Worker liefert das Frontend (statische Assets
// aus dem Vite-Build) UND die GraphQL-API unter /graphql aus.
// Pro App einen eigenen Worker-`name` und Datenbank-`name` wählen.
export default defineConfig({
  worker: {
    name: 'macvibes-app',
    compatibilityDate: '2026-12-16',
    entrypoint,
    assets: {
      notFoundHandling: 'single-page-application',
      // /graphql immer an den Worker, auch bei Browser-Navigation (GraphiQL).
      runWorkerFirst: ['/graphql'],
    },
    env: {
      // `cf deploy` legt die Datenbank beim ersten Deploy selbst an; das
      // Schema spielt der Worker beim ersten Request ein (worker/db/migrate.ts).
      DB: bindings.d1({ name: 'macvibes-app' }),
    },
  },
});
