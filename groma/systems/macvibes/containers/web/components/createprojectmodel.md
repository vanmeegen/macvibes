---
type: C4 Component
title: Neues-Projekt-Model
status: stable
groma:
  id: createprojectmodel
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/CreateProjectModel.ts
      symbol: CreateProjectModel
description: Präsentationsmodell des Dialogs zum Anlegen eines Projekts.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/CreateProjectModel.ts](../../../../../../apps/web/src/models/CreateProjectModel.ts) | [apps/web/src/models/ProjectsStore.ts](../../../../../../apps/web/src/models/ProjectsStore.ts) | Legt das Projekt an | Funktionsaufruf |
