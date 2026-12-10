---
type: C4 Component
title: Port-Service
status: stable
groma:
  id: portservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/portService.ts
description: Vergibt freie Preview-Ports und prüft sie auch auf dem Loopback.
---
