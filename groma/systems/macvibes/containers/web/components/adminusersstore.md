---
type: C4 Component
title: Admin-Benutzer-Store
status: stable
groma:
  id: adminusersstore
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/AdminUsersStore.ts
      symbol: AdminUsersStore
description: Benutzerliste sowie Freischalten und Ablehnen auf der Admin-Seite.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/AdminUsersStore.ts](../../../../../../apps/web/src/models/AdminUsersStore.ts) | [apps/web/src/api/graphqlClient.ts](../../../../../../apps/web/src/api/graphqlClient.ts) | Lädt und schaltet frei | Funktionsaufruf |
