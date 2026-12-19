# Cloudflare (Worker + GraphQL + D1)

Kostenlos hostbarer Full-Stack-Starter: **ein** Cloudflare Worker liefert das
React-+-MobX-Frontend aus und beantwortet GraphQL unter `/graphql`
(GraphQL Yoga + Pothos). Daten liegen in **D1** (Cloudflares SQLite),
angesprochen über Drizzle ORM. Beispiel-Domäne: geteilte Highscores.

Läuft im Gratis-Tarif von Cloudflare (Workers Free: 100.000 Requests/Tag,
D1 Free: 5 Mio. gelesene Zeilen/Tag, 500 MB pro Datenbank). Wird ein
Tageslimit überschritten, schlagen Anfragen bis 00:00 UTC fehl — es
entstehen keine Kosten.

## Lokal entwickeln

```sh
bun install
bun run dev
```

Frontend und API laufen auf <http://localhost:5173> (PORT überschreibbar);
GraphiQL unter <http://localhost:5173/graphql>. `dev` spielt vorher die
Migrationen in die lokale D1 ein (`.wrangler/state`). Lokal braucht es
weder Cloudflare-Account noch Netz.

## Datenbankschema ändern

1. `worker/db/schema.ts` anpassen.
2. `bun run db:generate` — erzeugt eine neue SQL-Migration in `drizzle/`.
3. `bun run dev` neu starten (lokal) bzw. `bun run deploy` (remote) spielt sie ein.

## Deployen (einmalig einrichten, danach ein Befehl)

```sh
bun run cf:login    # Cloudflare-Account im Browser verbinden (Gratis-Account reicht)
bun run cf:setup    # legt die D1-Datenbank "macvibes-app" an (Standort-Hinweis: Westeuropa)
bun run deploy      # baut, spielt Migrationen remote ein, deployt
```

Danach genügt `bun run deploy`. Die App ist unter
`https://macvibes-app.<dein-subdomain>.workers.dev` erreichbar.

Für eine zweite App in `wrangler.jsonc` `name` und `database_name` ändern
und den Namen in `cf:setup` (package.json) mitziehen.

Ohne Browser-Login (z. B. CI): ein API-Token mit Workers- und D1-Rechten als
`CLOUDFLARE_API_TOKEN` setzen, dann entfällt `cf:login`.

## Frontend woanders hosten (z. B. GitHub Pages)

Die API erlaubt standardmäßig alle Origins (CORS). In
`src/models/ScoresStore.ts` `GRAPHQL_URL` auf die volle Worker-URL setzen.
Einschränken über die `cors`-Option in `worker/index.ts`.

## Struktur

- `worker/` — Backend im Worker: `index.ts` (Einstieg), `graphql/schema.ts`
  (Pothos-Schema + Resolver), `db/schema.ts` (Drizzle-Tabellen), `env.ts`
  (Bindings).
- `src/` — Frontend: React + MobX (`ScoresStore` als Presentation Model).
- `drizzle/` — SQL-Migrationen (generiert).
- `wrangler.jsonc` — Worker-, Asset- und D1-Konfiguration.

Weitere Befehle: `bun run typecheck`, `bun run build`, `bun run preview`.

## Hinweise

- Im Worker gibt es **kein** `bun:sqlite`, kein Dateisystem und keine
  Bun-APIs — er läuft in Cloudflares Runtime (workerd). Bun ist hier nur
  Paketmanager und Skript-Runner.
- Das Vite-Plugin ist bewusst auf 1.x gepinnt: 2.x (Dezember 2026) liest
  `wrangler.jsonc` nicht mehr, sondern ein neues `cloudflare.config.ts`
  (Migration: `npx cf migrate`).
