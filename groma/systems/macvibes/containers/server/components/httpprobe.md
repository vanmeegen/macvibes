---
type: C4 Component
title: HTTP-Probe
status: stable
groma:
  id: httpprobe
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/preview/httpProbe.ts
      symbol: httpProbe
description: 'Health-Check des Dev-Servers: jede HTTP-Antwort zählt als erreichbar, ohne Redirects zu folgen.'
---
