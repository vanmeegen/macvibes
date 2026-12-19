# Projekt-Kontext für den Agenten (macvibes · Cloudflare)

Vite+-Projekt mit Cloudflare Worker (`cf`-CLI, `cloudflare.config.ts`). Der
Dev-Server läuft **bereits** (`bun run dev`); Änderungen erscheinen per HMR
**sofort in der Live-Preview**. Frontend und GraphQL-API (`/graphql`) laufen auf
demselben Port.

## Struktur (hier bearbeiten — relative Pfade, nicht nach `/home/...`)

- **`src/`** — Frontend: React + MobX.
  - **`src/App.tsx` — Wurzel-Komponente, HIER die UI aufbauen.** Nur was von hier
    gerendert wird, ist in der Preview sichtbar.
  - `src/models/` (MobX-Stores: `makeAutoObservable`, **keine Vererbung**;
    Komponenten in `observer(...)` wickeln), `src/styles.css`.
  - `index.html` — Shell, lädt `src/main.tsx`. Fast nie ändern.
- **`worker/`** — Backend, läuft in der Cloudflare-Runtime (workerd), NICHT in Bun:
  - `worker/graphql/schema.ts` — Pothos-Schema und Resolver (Kontext: `db`).
  - `worker/db/schema.ts` — Drizzle-Tabellen (D1 = SQLite).
  - `worker/db/migrate.ts` — spielt Migrationen beim ersten Request ein. Nicht ändern.
- **`test/`** — Vitest-Tests im Workers-Runtime (`import … from 'vite-plus/test'`).
- `cloudflare.config.ts` — Bindings (z. B. `DB`). Neue Bindings hier eintragen,
  dann `bun run check` (erzeugt die Typen neu).

## Regeln

- Im Worker **keine** Bun- oder Node-APIs (`bun:sqlite`, `fs`, `process`) — nur
  Web-Standards und Bindings über `import { env } from 'cloudflare:workers'`.
  Datenbankzugriff ausschließlich über Drizzle (`ctx.db`), Abfragen sind asynchron.
- Schema geändert? `bun run db:generate` ausführen (erzeugt SQL in `drizzle/`). Der
  Worker spielt die Migration beim nächsten Request selbst ein. Dateien in
  `drizzle/` nicht von Hand bearbeiten.
- Eingaben in Mutationen serverseitig prüfen — die API ist öffentlich.
- Frontend und Backend in ihren Ordnern erweitern; **keine** eigenständige
  `*.html` anlegen.
- Nach dem Bauen `bun run check` (Format, Oxlint, Typen) und `bun run test` laufen
  lassen und Fehler beheben (`bunx vp check --fix` behebt Format und einfache
  Lint-Funde).
- Nicht deployen (`bun run deploy`) — das macht der Nutzer selbst.
