---
type: C4 Component
title: Migrationen
status: stable
groma:
  id: migrate
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/db/migrate.ts
      symbol: runMigrations
description: Wendet die Drizzle-Migrationen beim Start an.
---
