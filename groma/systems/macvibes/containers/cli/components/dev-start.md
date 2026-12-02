---
type: C4 Component
title: Dev-Start mit Preflight
status: stable
groma:
  id: dev-start
  parent: cli
  code:
    - scanner: typescript
      file: scripts/dev.ts
    - scanner: typescript
      file: scripts/preflight.ts
      symbol: preflight
description: Prüft vor dem Start die Umgebung und startet Web und Server im Vordergrund.
---
