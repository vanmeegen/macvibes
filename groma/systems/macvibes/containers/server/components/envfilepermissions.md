---
type: C4 Component
title: .env-Rechteprüfung
status: stable
groma:
  id: envfilepermissions
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/envFilePermissions.ts
      symbol: warnIfEnvFileReadable
description: Meldet eine für Gruppe oder andere lesbare .env, weil dort der Claude-Token im Klartext steht.
---
