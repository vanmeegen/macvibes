---
type: C4 Component
title: Preview-Status-Push
status: stable
groma:
  id: previewstatuspush
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/previewStatusPush.ts
description: Hält den zuletzt vom Daemon gemeldeten Status und erkennt, wann er veraltet ist.
---
