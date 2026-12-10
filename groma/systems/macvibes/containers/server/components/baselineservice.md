---
type: C4 Component
title: Baseline-Service
status: stable
groma:
  id: baselineservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/baselineService.ts
description: Friert pro Template eine MicroVM mit installierten Abhängigkeiten, Agent SDK und Supervisor als Snapshot ein.
---
