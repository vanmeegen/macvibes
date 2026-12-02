---
type: C4 Component
title: Rate-Limiter
status: stable
groma:
  id: ratelimiter
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/rateLimiter.ts
description: Sliding-Window-Zähler im Speicher für die unauthentifizierte Fläche.
---
