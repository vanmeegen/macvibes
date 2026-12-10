---
type: C4 Component
title: Berechtigungs-Nachprüfung
status: stable
groma:
  id: revalidatestream
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/revalidateStream.ts
      symbol: revalidateStream
description: Prüft die Berechtigung während einer langlebigen Subscription erneut.
---
