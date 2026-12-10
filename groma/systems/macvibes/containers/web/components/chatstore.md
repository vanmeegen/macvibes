---
type: C4 Component
title: Chat-Store
status: stable
groma:
  id: chatstore
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/ChatStore.ts
      symbol: ChatStore
description: Nachrichten eines Projekts, Senden, Stopp und der Ereignisstrom vom Server.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/ChatStore.ts](../../../../../../apps/web/src/models/ChatStore.ts) | [apps/web/src/api/graphqlClient.ts](../../../../../../apps/web/src/api/graphqlClient.ts) | Sendet und abonniert | Funktionsaufruf |
