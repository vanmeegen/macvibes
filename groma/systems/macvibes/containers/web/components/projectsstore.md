---
type: C4 Component
title: Projekt-Store
status: stable
groma:
  id: projectsstore
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/ProjectsStore.ts
description: Projektliste und die Aktionen darauf.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/ProjectsStore.ts](../../../../../../apps/web/src/models/ProjectsStore.ts) | [apps/web/src/api/graphqlClient.ts](../../../../../../apps/web/src/api/graphqlClient.ts) | Lädt Projekte | Funktionsaufruf |
