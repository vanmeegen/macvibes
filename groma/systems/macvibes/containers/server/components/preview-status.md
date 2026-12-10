---
type: C4 Component
title: Preview-Status
status: stable
groma:
  id: preview-status
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/preview/status.ts
description: Zustandsvokabular des Dev-Servers (starting, ready, restarting, failed, stopped), neutral für Host und Daemon.
---
