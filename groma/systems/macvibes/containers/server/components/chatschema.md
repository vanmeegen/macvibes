---
type: C4 Component
title: Chat-Schema
status: stable
groma:
  id: chatschema
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/chatSchema.ts
description: GraphQL-Operationen für Nachrichten, das Senden und Stoppen eines Turns und den Ereignisstrom als Subscription.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/schema/chatSchema.ts](../../../../../../apps/server/src/schema/chatSchema.ts) | [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | Startet und stoppt Turns | Funktionsaufruf |
| [apps/server/src/schema/chatSchema.ts](../../../../../../apps/server/src/schema/chatSchema.ts) | [apps/server/src/services/projectSessionService.ts](../../../../../../apps/server/src/services/projectSessionService.ts) | Sendet über die Projekt-Sitzung | Funktionsaufruf |
