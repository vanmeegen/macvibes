---
type: C4 Component
title: Modellserver-Start
status: stable
groma:
  id: modelserverservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/modelServerService.ts
description: Startet oMLX und die optionale LiteLLM-Bridge als mitlaufende Prozesse.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/modelServerService.ts](../../../../../../apps/server/src/services/modelServerService.ts) | [oMLX](../../../../../externals/omlx.md "omlx") | Startet den Modellserver | Prozess |
