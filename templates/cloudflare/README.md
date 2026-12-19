# Cloudflare (Worker + GraphQL + D1)

Kostenlos hostbarer Full-Stack-Starter auf der aktuellen Cloudflare-Toolchain:
**ein** Worker liefert das React-+-MobX-Frontend aus und beantwortet GraphQL
unter `/graphql` (GraphQL Yoga + Pothos). Daten liegen in **D1** (Cloudflares
SQLite), angesprochen über Drizzle ORM. Beispiel-Domäne: geteilte Highscores.

Toolchain (Stand Dezember 2026):

- **`cf`** — das neue Cloudflare-CLI (Dev, Build, Deploy, D1, Login),
  konfiguriert über `cloudflare.config.ts`.
- **Vite+** (`vp`) — Vite 8 + Rolldown, Vitest 5, Oxlint, Oxfmt und der
  TypeScript-Typecheck `tsrs`; `vp check` prüft Format, Lint und Typen in einem
  Lauf.
- **`@cloudflare/vite-plugin` 2** — der Worker läuft im Dev-Server und in den
  Tests im echten Workers-Runtime (workerd).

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
GraphiQL unter <http://localhost:5173/graphql>. Lokal braucht es weder
Cloudflare-Account noch Netz; die lokale D1 liegt unter `.cloudflare/state`.

`cf` lädt `cloudflare.config.ts` nur unter **Node.js ≥ 22.18**, nicht unter
Bun. Unter Linux und Windows bringt das Template sein Node selbst mit
(`optionalDependencies`, Node 26 LTS) — Bun bleibt Paketmanager und
Skript-Runner. Die Skripte starten `vp` und `cf` über `scripts/node.ts`
unter diesem Node (ein nacktes `node` im Skript würde `bun run` auf Bun
umbiegen). Unter macOS gibt es das Paket nicht; dort Node ≥ 22.18
installieren (z. B. `brew install node`).

## Prüfen und testen

```sh
bun run check   # Worker-Typen erzeugen, dann Format + Oxlint + Typecheck (vp check)
bun run test    # Vitest im Workers-Runtime mit lokaler D1
bun run format  # Oxfmt
```

## Datenbankschema ändern

1. `worker/db/schema.ts` anpassen.
2. `bun run db:generate` — erzeugt eine neue SQL-Migration in `drizzle/`.

Mehr ist nicht nötig: Der Worker spielt fehlende Migrationen beim ersten
Request selbst ein (`worker/db/migrate.ts`, gebündelt per `import.meta.glob`),
lokal wie nach dem Deploy. Die Buchführung (`d1_migrations`) ist dieselbe wie
bei `cf d1 migrations` und `wrangler`.

## Deployen

```sh
bun run cf:login    # einmalig: Cloudflare-Account im Browser verbinden (Gratis-Account reicht)
bun run deploy      # baut und deployt; legt die D1-Datenbank beim ersten Mal selbst an
```

Danach genügt `bun run deploy`. Für eine zweite App in `cloudflare.config.ts`
den Worker-`name` und den Datenbank-`name` ändern. Ohne Browser-Login (z. B.
CI): ein API-Token als `CLOUDFLARE_API_TOKEN` setzen.

## Frontend woanders hosten (z. B. GitHub Pages)

Die API erlaubt standardmäßig alle Origins (CORS). In
`src/models/ScoresStore.ts` `GRAPHQL_URL` auf die volle Worker-URL setzen.
Einschränken über die `cors`-Option in `worker/index.ts`.

## Struktur

- `worker/` — Backend im Worker: `index.ts` (Einstieg), `graphql/schema.ts`
  (Pothos-Schema + Resolver), `db/schema.ts` (Drizzle-Tabellen),
  `db/migrate.ts` + `db/migrations.ts` (Selbst-Migration).
- `src/` — Frontend: React + MobX (`ScoresStore` als Presentation Model).
- `test/` — Vitest-Tests, laufen im Workers-Runtime.
- `drizzle/` — SQL-Migrationen (generiert).
- `cloudflare.config.ts` — Worker, Assets, D1-Binding.
- `vite.config.ts` — Vite+, Lint- und Format-Regeln.

## Hinweise

- Im Worker gibt es **kein** `bun:sqlite`, kein Dateisystem und keine
  Bun-APIs — er läuft in Cloudflares Runtime (workerd). Bindings kommen über
  `import { env } from 'cloudflare:workers'`; ihre Typen erzeugt
  `cf workers types` nach `.cloudflare/types`.
- Drizzle bleibt bewusst auf der stabilen Linie (0.45 / drizzle-kit 0.31);
  1.0 ist noch Release Candidate.
