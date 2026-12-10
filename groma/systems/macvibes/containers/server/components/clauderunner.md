---
type: C4 Component
title: Host-Runner
status: stable
groma:
  id: clauderunner
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/claudeRunner.ts
description: Führt den Agenten direkt auf dem Host aus; für die Entwicklung ohne microsandbox.
---
