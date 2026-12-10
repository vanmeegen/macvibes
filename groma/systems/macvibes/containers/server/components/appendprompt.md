---
type: C4 Component
title: Zusatz-Systemanweisung
status: stable
groma:
  id: appendprompt
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/appendPrompt.ts
      symbol: defaultAppendSystemPrompt
description: Die eingebaute Zusatzanweisung an das Modell, eine Quelle für Daemon und Host-Runner.
---
