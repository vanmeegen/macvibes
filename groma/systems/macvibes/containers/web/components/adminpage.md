---
type: C4 Component
title: Admin-Seite
status: stable
groma:
  id: adminpage
  parent: web
  code:
    - scanner: react
      file: apps/web/src/pages/AdminPage.tsx
    - scanner: typescript
      file: apps/web/src/pages/AdminPage.tsx
      symbol: AdminPage
description: 'Benutzerverwaltung für Administratoren: neue Konten freischalten oder ablehnen.'
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/pages/AdminPage.tsx](../../../../../../apps/web/src/pages/AdminPage.tsx) | [apps/web/src/models/AdminUsersStore.ts](../../../../../../apps/web/src/models/AdminUsersStore.ts) | Verwaltet Benutzer | Funktionsaufruf |
