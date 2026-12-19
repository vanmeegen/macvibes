import { drizzle } from 'drizzle-orm/d1';
import { createYoga } from 'graphql-yoga';
import type { Env } from './env';
import { schema, type GraphQLContext } from './graphql/schema';

// Yoga einmal pro Isolate anlegen; die D1-Bindung kommt pro Request aus `env`.
const yoga = createYoga<{ env: Env }, GraphQLContext>({
  schema,
  graphqlEndpoint: '/graphql',
  context: ({ env }) => ({ db: drizzle(env.DB) }),
  // CORS: standardmäßig sind alle Origins erlaubt — so kann auch ein Frontend
  // auf GitHub Pages die API nutzen. Zum Einschränken z. B.:
  // cors: { origin: ['https://<user>.github.io'] },
});

export default {
  fetch(request, env) {
    // Alles außer /graphql liefert Cloudflare direkt als statisches Asset aus.
    return yoga.fetch(request, { env });
  },
} satisfies ExportedHandler<Env>;
