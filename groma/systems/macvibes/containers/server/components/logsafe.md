---
type: C4 Component
title: Log-Sanitizer
status: stable
groma:
  id: logsafe
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/logSafe.ts
      symbol: logSafe
description: Entschärft Text aus untrusted VMs und von unangemeldeten Clients, bevor er in Logs landet.
---
