---
type: C4 Component
title: Shutdown-Sequenz
status: stable
groma:
  id: shutdownsequence
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/shutdownSequence.ts
description: Geordnetes Herunterfahren mit Fristen pro Schritt, damit Sandboxes gestoppt und letzte Turns committet werden.
---
