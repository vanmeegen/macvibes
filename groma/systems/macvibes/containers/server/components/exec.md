---
type: C4 Component
title: Kommando-Ausführung
status: stable
groma:
  id: exec
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/exec.ts
description: Plattformneutrales Ausführen von Shell-Kommandos über bun exec, inklusive Beenden ganzer Prozessbäume.
---
