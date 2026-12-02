---
type: C4 Component
title: 'Shared: Domäne'
status: stable
groma:
  id: shared-domain
  parent: server
  code:
    - scanner: typescript
      file: packages/shared/src/index.ts
    - scanner: typescript
      file: packages/shared/src/domain/branchName.ts
    - scanner: typescript
      file: packages/shared/src/domain/shutdownTimings.ts
description: Branch-Namen aus Benutzer und Projekt sowie die Shutdown-Fristen.
---
