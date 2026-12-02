---
type: C4 Component
title: Auth-Service
status: stable
groma:
  id: authservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/authService.ts
description: Registrierung, Login und Sitzungen mit argon2id-Hashes.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/authService.ts](../../../../../../apps/server/src/services/authService.ts) | [apps/server/src/db/client.ts](../../../../../../apps/server/src/db/client.ts) | Speichert Benutzer und Sitzungen | SQLite |
