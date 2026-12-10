---
type: C4 Component
title: Chat-Nachrichtenspeicher
status: stable
groma:
  id: chatmessagestore
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/chat/chatMessageStore.ts
description: Persistiert Chat-Zeilen mit Größenobergrenze pro Zeile.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/chat/chatMessageStore.ts](../../../../../../apps/server/src/services/chat/chatMessageStore.ts) | [apps/server/src/db/client.ts](../../../../../../apps/server/src/db/client.ts) | Schreibt Chat-Zeilen | SQLite |
