---
type: C4 Component
title: Daemon-Protokoll
status: stable
groma:
  id: daemon-protokoll
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemon/protocol.ts
description: Nachrichtenformat zwischen Host und Agent-Daemon mit defensivem Parsen auf beiden Seiten.
---
