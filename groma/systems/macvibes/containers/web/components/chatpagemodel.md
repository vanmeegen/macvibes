---
type: C4 Component
title: Chat-Seiten-Model
status: stable
groma:
  id: chatpagemodel
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/ChatPageModel.ts
description: 'Lebenszyklus der Chat-Seite: Projekt öffnen und schließen, Preview-URL bilden.'
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/ChatPageModel.ts](../../../../../../apps/web/src/models/ChatPageModel.ts) | [apps/web/src/models/ChatStore.ts](../../../../../../apps/web/src/models/ChatStore.ts) | Öffnet den Chat | Funktionsaufruf |
| [apps/web/src/models/ChatPageModel.ts](../../../../../../apps/web/src/models/ChatPageModel.ts) | [apps/web/src/models/ProjectsStore.ts](../../../../../../apps/web/src/models/ProjectsStore.ts) | Betritt das Projekt | Funktionsaufruf |
