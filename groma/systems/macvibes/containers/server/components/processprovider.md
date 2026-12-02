---
type: C4 Component
title: Prozess-Provider
status: stable
groma:
  id: processprovider
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/processProvider.ts
description: Führt den Dev-Server direkt auf dem Host aus, ohne Isolation; nur für Entwicklung und Tests.
---
