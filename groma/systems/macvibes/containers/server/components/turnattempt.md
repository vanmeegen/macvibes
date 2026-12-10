---
type: C4 Component
title: Turn-Versuch
status: stable
groma:
  id: turnattempt
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/chat/turnAttempt.ts
description: Ein einzelner Versuch eines Turns samt Auswertung, ob ein Abbruch nach sinnvollen Ereignissen fortsetzbar ist.
---
