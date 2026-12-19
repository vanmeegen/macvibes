import { defineConfig } from 'drizzle-kit';

// `bun run db:generate` erzeugt aus worker/db/schema.ts SQL-Migrationen in
// ./drizzle — wrangler spielt sie lokal (dev) und remote (deploy) ein.
export default defineConfig({
  dialect: 'sqlite',
  schema: './worker/db/schema.ts',
  out: './drizzle',
});
