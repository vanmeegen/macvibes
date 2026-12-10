---
type: C4 Component
title: Konfigurations-Warmup
status: stable
groma:
  id: configwarmup
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/chat/configWarmup.ts
description: Wärmt die Agent-Session eines Projekts vor, damit der erste Turn nicht auf den Start wartet.
---
