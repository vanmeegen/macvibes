---
type: C4 Component
title: Freigabe bei Stream-Ende
status: stable
groma:
  id: releaseonclose
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/releaseOnClose.ts
      symbol: releaseOnClose
description: Garantiert, dass eine Subscription ihre Ressourcen genau einmal freigibt, egal wie der Stream endet.
---
