---
type: C4 Component
title: Shutdown
status: stable
groma:
  id: shutdown
  parent: cli
  code:
    - scanner: typescript
      file: scripts/shutdown.ts
description: Beendet Web, Server, Egress-Proxy und alle laufenden macvibes-MicroVMs; idempotent.
---
