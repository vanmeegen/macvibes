---
type: C4 Component
title: SDK-Nachrichten-Mapping
status: stable
groma:
  id: sdkmessagemapping
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/sdkMessageMapping.ts
      symbol: agentEventsFromMessage
description: Bildet Nachrichten des Agent SDK auf Agent-Ereignisse ab, einheitlich für Daemon und Host-Runner.
---
