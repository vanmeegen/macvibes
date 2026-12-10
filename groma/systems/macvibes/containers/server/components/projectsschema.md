---
type: C4 Component
title: Projekt-Schema
status: stable
groma:
  id: projectsschema
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/projectsSchema.ts
description: GraphQL-Operationen für Projekte, Vorlagen, Modellwahl, das Betreten eines Projekts und die Gateway-Ports.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/schema/projectsSchema.ts](../../../../../../apps/server/src/schema/projectsSchema.ts) | [apps/server/src/services/projectsService.ts](../../../../../../apps/server/src/services/projectsService.ts) | Verwaltet Projekte | Funktionsaufruf |
| [apps/server/src/schema/projectsSchema.ts](../../../../../../apps/server/src/schema/projectsSchema.ts) | [apps/server/src/services/projectSessionService.ts](../../../../../../apps/server/src/services/projectSessionService.ts) | Öffnet Projekte | Funktionsaufruf |
