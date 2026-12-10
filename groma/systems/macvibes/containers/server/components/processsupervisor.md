---
type: C4 Component
title: Prozess-Supervisor
status: stable
groma:
  id: processsupervisor
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/processSupervisor.ts
description: 'Generischer Watchdog für Host-Prozesse: Dev-Server im Prozess-Provider, oMLX und LiteLLM-Bridge.'
---
