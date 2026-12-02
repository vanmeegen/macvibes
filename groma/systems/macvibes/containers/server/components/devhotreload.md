---
type: C4 Component
title: Dev-Hot-Reload
status: stable
groma:
  id: devhotreload
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/devHotReload.ts
description: Räumt Listener und Timer der vorigen Ausführung ab, wenn bun --hot das Entry-Modul neu lädt; in Produktion ohne Wirkung.
---
