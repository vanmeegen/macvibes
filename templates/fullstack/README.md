# Fullstack (Bun + GraphQL + React)

Miniatur des macvibes-Stacks: `Bun.serve` mit GraphQL Yoga + Pothos und
Drizzle ORM auf `bun:sqlite` im Server, dazu ein React-+-MobX-Frontend mit
[Vite+](https://viteplus.dev) (Vite 8, Vitest, Oxlint, Oxfmt). Beispiel-Domäne:
Notizen anlegen und auflisten.

Alles läuft unter **Bun allein** — auch `vp` braucht kein Node.js.

## Starten

```sh
bun install
bun run dev
```

- Frontend: <http://localhost:5173> (proxied `/graphql` an den Server)
- GraphQL-Server: <http://localhost:4000/graphql>

Die SQLite-Datenbank wird beim Start unter `apps/server/data/app.db` angelegt.

## Struktur

- `apps/server` — Bun.serve, GraphQL Yoga, Pothos-Schema, Drizzle ORM; Tests mit `bun test`
- `apps/web` — React, MobX (`NotesStore` als Presentation Model), Vite+; Tests mit Vitest
  (`vp test`, Imports aus `vite-plus/test`)
- `vite.config.ts` — Format- und Lint-Konfiguration für das ganze Monorepo

## Befehle

| Befehl              | Was passiert                                                     |
| ------------------- | ---------------------------------------------------------------- |
| `bun run check`     | Oxfmt + Oxlint + Typecheck (tsrs) über beide Apps (`vp check`)   |
| `bun run format`    | Format und einfache Lint-Funde automatisch beheben               |
| `bun run typecheck` | nur Typecheck                                                    |
| `bun run test`      | Vitest (Web) und `bun test` (Server)                             |
| `bun run build`     | Typecheck + Produktions-Build des Frontends nach `apps/web/dist` |

`bun test` direkt im Wurzelverzeichnis prüft nur den Server (`bunfig.toml`) —
die Web-Tests brauchen Vitest, also `bun run test`.
