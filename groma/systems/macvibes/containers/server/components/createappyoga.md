---
type: C4 Component
title: GraphQL-Yoga-App
status: stable
groma:
  id: createappyoga
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/createAppYoga.ts
  technology: GraphQL Yoga
description: Baut die Yoga-Instanz mit Kontext, Session und Origin-Politik.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/createAppYoga.ts](../../../../../../apps/server/src/http/createAppYoga.ts) | [apps/server/src/schema/index.ts](../../../../../../apps/server/src/schema/index.ts) | Führt das Schema aus | Funktionsaufruf |
