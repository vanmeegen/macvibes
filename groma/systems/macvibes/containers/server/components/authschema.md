---
type: C4 Component
title: Auth-Schema
status: stable
groma:
  id: authschema
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/authSchema.ts
description: GraphQL-Operationen für Registrierung, Login, Logout sowie das Freischalten und Ablehnen neuer Benutzer.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/schema/authSchema.ts](../../../../../../apps/server/src/schema/authSchema.ts) | [apps/server/src/services/authService.ts](../../../../../../apps/server/src/services/authService.ts) | Authentifiziert Benutzer | Funktionsaufruf |
