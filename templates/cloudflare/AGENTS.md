# Projekt-Kontext für den Agenten (macvibes · Cloudflare)

Vite-Projekt mit Cloudflare Worker. Der Dev-Server läuft **bereits** (`bun run dev`);
Änderungen erscheinen per HMR **sofort in der Live-Preview**. Frontend und
GraphQL-API (`/graphql`) laufen auf demselben Port.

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
  - `worker/env.ts` — Bindings aus `wrangler.jsonc`.

## Regeln

- Im Worker **keine** Bun- oder Node-APIs (`bun:sqlite`, `fs`, `process`) — nur
  Web-Standards und Cloudflare-Bindings. Datenbankzugriff ausschließlich über
  Drizzle (`ctx.db`), Abfragen sind asynchron.
- Schema geändert? `bun run db:generate` ausführen (erzeugt SQL in `drizzle/`);
  die Migration wird beim nächsten Start von `bun run dev` lokal eingespielt.
  Die Dateien in `drizzle/` nicht von Hand bearbeiten.
- Eingaben in Mutationen serverseitig prüfen — die API ist öffentlich.
- Frontend und Backend in ihren Ordnern erweitern; **keine** eigenständige
  `*.html` anlegen.
- Nach dem Bauen `bun run typecheck` laufen lassen und Fehler beheben.
- Nicht deployen (`bun run deploy`) — das macht der Nutzer selbst.
