---
type: C4 Component
title: Datenbank-Schema
status: stable
groma:
  id: db-schema
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/db/schema/chatMessages.ts
    - scanner: typescript
      file: apps/server/src/db/schema/projects.ts
    - scanner: typescript
      file: apps/server/src/db/schema/sessions.ts
      symbol: sessions
    - scanner: typescript
      file: apps/server/src/db/schema/users.ts
    - scanner: typescript
      file: apps/server/src/db/schema/index.ts
description: Tabellen für Benutzer, Sitzungen, Projekte und Chat-Nachrichten.
---
