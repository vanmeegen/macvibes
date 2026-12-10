---
type: C4 Component
title: Login-Model
status: stable
groma:
  id: loginmodel
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/LoginModel.ts
description: Zustand des Formulars für Anmeldung und Registrierung, inklusive Bootstrap-Token für das erste Konto.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/models/LoginModel.ts](../../../../../../apps/web/src/models/LoginModel.ts) | [apps/web/src/models/AuthStore.ts](../../../../../../apps/web/src/models/AuthStore.ts) | Registriert und meldet an | Funktionsaufruf |
