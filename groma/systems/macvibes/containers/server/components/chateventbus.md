---
type: C4 Component
title: Chat-Ereignisbus
status: stable
groma:
  id: chateventbus
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/chat/chatEventBus.ts
description: Verteilt die Ereignisse laufender Turns an die Subscriptions und weiß, ob für ein Projekt gerade ein Turn läuft.
---
