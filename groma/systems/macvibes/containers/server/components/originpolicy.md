---
type: C4 Component
title: Origin-Politik
status: stable
groma:
  id: originpolicy
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/originPolicy.ts
description: CORS- und CSRF-Regeln der GraphQL-API, weil die Preview same-site zur App ist.
---
