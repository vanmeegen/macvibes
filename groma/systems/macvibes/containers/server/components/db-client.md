---
type: C4 Component
title: Datenbank-Client
status: stable
groma:
  id: db-client
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/db/client.ts
  technology: bun:sqlite, Drizzle
description: Öffnet die SQLite-Datei über bun:sqlite und Drizzle und setzt restriktive Dateirechte.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/db/client.ts](../../../../../../apps/server/src/db/client.ts) | [SQLite-Datenbank](sqlite-datenbank.md "sqlite-datenbank") | Liest und schreibt | bun:sqlite |
