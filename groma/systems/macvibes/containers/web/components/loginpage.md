---
type: C4 Component
title: Login-Seite
status: stable
groma:
  id: loginpage
  parent: web
  code:
    - scanner: react
      file: apps/web/src/pages/LoginPage.tsx
    - scanner: typescript
      file: apps/web/src/pages/LoginPage.tsx
description: Anmeldung und Registrierung.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/pages/LoginPage.tsx](../../../../../../apps/web/src/pages/LoginPage.tsx) | [apps/web/src/models/AuthStore.ts](../../../../../../apps/web/src/models/AuthStore.ts) | Meldet Benutzer an | Funktionsaufruf |
| [apps/web/src/pages/LoginPage.tsx](../../../../../../apps/web/src/pages/LoginPage.tsx) | [apps/web/src/models/LoginModel.ts](../../../../../../apps/web/src/models/LoginModel.ts) | Bindet das Formular | Funktionsaufruf |
