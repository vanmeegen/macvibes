# Projekt-Kontext für den Agenten (macvibes · Fullstack)

Bun-Workspaces-Monorepo mit **Vite+** (`vp`) als Frontend-Toolchain. Der Dev-Server
läuft **bereits** (`bun run dev`); Änderungen erscheinen per HMR **sofort in der
Live-Preview**. Alles läuft unter Bun — es gibt kein Node.js in dieser Umgebung.

## Struktur (hier bearbeiten — relative Pfade, nicht nach `/home/...`)

- **`apps/web/`** — Frontend: React 19 + MobX, Dev-Server und Build über Vite+.
  - **`apps/web/src/App.tsx` — Wurzel-Komponente, HIER die UI aufbauen.** Nur was von
    hier gerendert wird, ist in der Preview sichtbar.
  - `apps/web/src/components/` (Komponenten — Ordner bei Bedarf anlegen), `apps/web/src/models/` (MobX-Stores:
    `makeAutoObservable`, **keine Vererbung**; Komponenten in `observer(...)` wickeln),
    `apps/web/src/styles.css`.
  - Tests neben dem Code (`*.test.ts`), Imports aus **`vite-plus/test`** (nicht `vitest`).
  - `apps/web/index.html` — Shell, lädt `src/main.tsx`. Fast nie ändern.
  - `apps/web/vite.config.ts` — Plugins, Dev-Server, `/graphql`-Proxy. Port-Einstellungen
    nicht ändern (die Plattform setzt `PORT`).
- **`apps/server/`** — Backend: `Bun.serve` + GraphQL Yoga + Pothos, Drizzle auf
  `bun:sqlite`. Schema/Resolver in `apps/server/src/graphql/`, DB in `apps/server/src/db/`.
  Tests mit `bun test` (`import … from 'bun:test'`).
- `vite.config.ts` (Wurzel) — Format- (Oxfmt) und Lint-Regeln (Oxlint) für **beide**
  Apps; paketspezifische Regeln als `lint.overrides`.

## Regeln

- Frontend und Backend in ihren `src/`-Bäumen erweitern; **keine** eigenständige
  `*.html` anlegen.
- Nach dem Bauen im Wurzelverzeichnis `bun run check` (Format, Oxlint, Typecheck) und
  `bun run test` laufen lassen und Fehler beheben. `bun run format` behebt Format und
  einfache Lint-Funde.
- Werkzeuge über die Skripte bzw. `bunx vp …` aufrufen — kein `npx`, kein `node`.
