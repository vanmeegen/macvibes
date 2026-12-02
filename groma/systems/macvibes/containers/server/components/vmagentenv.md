---
type: C4 Component
title: VM-Agent-Umgebung
status: stable
groma:
  id: vmagentenv
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/vmAgentEnv.ts
description: Baut die Umgebungsvariablen des Agenten in der VM, sodass er nur den Host-Proxy erreicht.
---
