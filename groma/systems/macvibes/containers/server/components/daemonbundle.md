---
type: C4 Component
title: Daemon-Bundle
status: stable
groma:
  id: daemonbundle
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemonBundle.ts
      symbol: buildDaemonBundle
description: Bündelt den Agent-Daemon zu einer Datei, die read-only in die VM gemountet wird.
---
