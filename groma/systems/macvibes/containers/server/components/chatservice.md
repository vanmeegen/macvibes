---
type: C4 Component
title: Chat-Service
status: stable
groma:
  id: chatservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/chatService.ts
description: 'Führt Chat-Turns aus: Warteschlange pro Projekt, Wiederholung, Stopp und Steering.'
---

Nimmt eine Nutzernachricht entgegen, stellt sicher, dass die Sandbox läuft, startet den Turn über den Agent-Runner und verteilt die Ereignisse an Speicher und Abonnenten. Nach jedem Turn stößt er den Auto-Commit an.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | [apps/server/src/agent/runner.ts](../../../../../../apps/server/src/agent/runner.ts) | Führt Turns aus | Funktionsaufruf |
| [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | [apps/server/src/services/chat/chatEventBus.ts](../../../../../../apps/server/src/services/chat/chatEventBus.ts) | Veröffentlicht Ereignisse | Funktionsaufruf |
| [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | [apps/server/src/services/chat/chatMessageStore.ts](../../../../../../apps/server/src/services/chat/chatMessageStore.ts) | Speichert Nachrichten | Funktionsaufruf |
| [apps/server/src/services/chatService.ts](../../../../../../apps/server/src/services/chatService.ts) | [apps/server/src/services/autoCommitService.ts](../../../../../../apps/server/src/services/autoCommitService.ts) | Committet nach dem Turn | Hook, in index.ts verdrahtet |
