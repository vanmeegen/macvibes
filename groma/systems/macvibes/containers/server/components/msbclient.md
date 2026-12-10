---
type: C4 Component
title: microsandbox-Client
status: stable
groma:
  id: msbclient
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/msbClient.ts
  technology: microsandbox SDK
description: Zugriff auf microsandbox über das offizielle SDK mit unterscheidbaren Fehlertypen.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/sandbox/msbClient.ts](../../../../../../apps/server/src/sandbox/msbClient.ts) | [microsandbox](../../../../../externals/microsandbox.md "microsandbox") | Erzeugt und forkt VMs | microsandbox SDK |
