---
type: C4 Component
title: Projekt-Service
status: stable
groma:
  id: projectsservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/projectsService.ts
description: Anlegen, Laden, Umbenennen, Kopieren und Löschen von Projekten mit Eigentümerprüfung.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/projectsService.ts](../../../../../../apps/server/src/services/projectsService.ts) | [apps/server/src/services/templatesService.ts](../../../../../../apps/server/src/services/templatesService.ts) | Liest die Vorlage | Funktionsaufruf |
| [apps/server/src/services/projectsService.ts](../../../../../../apps/server/src/services/projectsService.ts) | [apps/server/src/core/gitService.ts](../../../../../../apps/server/src/core/gitService.ts) | Legt Projekt-Branches an | git |
| [apps/server/src/services/projectsService.ts](../../../../../../apps/server/src/services/projectsService.ts) | [apps/server/src/core/workspaceService.ts](../../../../../../apps/server/src/core/workspaceService.ts) | Legt den Workspace an | Funktionsaufruf |
| [apps/server/src/services/projectsService.ts](../../../../../../apps/server/src/services/projectsService.ts) | [apps/server/src/db/client.ts](../../../../../../apps/server/src/db/client.ts) | Speichert Projekte | SQLite |
