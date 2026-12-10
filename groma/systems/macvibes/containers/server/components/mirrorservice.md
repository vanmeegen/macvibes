---
type: C4 Component
title: GitHub-Mirror
status: stable
groma:
  id: mirrorservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/mirrorService.ts
description: Spiegelt Projekt-Branches optional auf ein GitHub-Remote; der Token bleibt auf dem Host.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/mirrorService.ts](../../../../../../apps/server/src/services/mirrorService.ts) | [GitHub](../../../../../externals/github.md "github") | Spiegelt Projekt-Branches | git über HTTPS |
