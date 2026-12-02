---
type: C4 Component
title: Schritt-Frist
status: stable
groma:
  id: steptimeout
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/stepTimeout.ts
      symbol: runStepWithTimeout
description: Führt einen Aufräum-Schritt mit Frist aus, sodass weder Fehler noch Hänger die übrigen Schritte verhindern.
---
