import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import { createYoga } from 'graphql-yoga';
import { applyMigrations } from './db/migrate';
import { migrations } from './db/migrations';
import { schema } from './graphql/schema';
import type { GraphQLContext } from './graphql/schema';

const yoga = createYoga<object, GraphQLContext>({
  schema,
  graphqlEndpoint: '/graphql',
  context: () => ({ db: drizzle(env.DB) }),
  // CORS: standardmäßig sind alle Origins erlaubt — so kann auch ein Frontend
  // auf GitHub Pages die API nutzen. Zum Einschränken z. B.:
  // cors: { origin: ['https://<user>.github.io'] },
});

// Einmal pro Isolate: fehlende Migrationen einspielen. Schlägt das fehl,
// versucht es der nächste Request erneut.
let migrated: Promise<void> | undefined;
function ensureMigrated(): Promise<void> {
  migrated ??= applyMigrations(env.DB, migrations).catch((error: unknown) => {
    migrated = undefined;
    throw error;
  });
  return migrated;
}

export default {
  async fetch(request) {
    // Alles außer /graphql liefert Cloudflare direkt als statisches Asset aus.
    await ensureMigrated();
    return yoga.fetch(request);
  },
} satisfies ExportedHandler;
