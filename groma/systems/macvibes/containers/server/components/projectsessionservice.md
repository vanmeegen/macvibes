---
type: C4 Component
title: Projekt-Sitzungs-Service
status: stable
groma:
  id: projectsessionservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/projectSessionService.ts
description: Orchestriert projektübergreifend Sandbox-Manager, Chat-Service und Projekte beim Öffnen und Schließen.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/projectSessionService.ts](../../../../../../apps/server/src/services/projectSessionService.ts) | [apps/server/src/sandbox/sandboxManager.ts](../../../../../../apps/server/src/sandbox/sandboxManager.ts) | Stellt die Sandbox sicher | Funktionsaufruf, injiziert |
| [apps/server/src/services/projectSessionService.ts](../../../../../../apps/server/src/services/projectSessionService.ts) | [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | Sendet und setzt Turns fort | Funktionsaufruf |
