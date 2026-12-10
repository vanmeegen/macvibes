---
type: C4 Component
title: Auth-Store
status: stable
groma:
  id: authstore
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/AuthStore.ts
description: Angemeldeter Benutzer, Login und Logout.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/AuthStore.ts](../../../../../../apps/web/src/models/AuthStore.ts) | [apps/web/src/api/graphqlClient.ts](../../../../../../apps/web/src/api/graphqlClient.ts) | Authentifiziert | Funktionsaufruf |
