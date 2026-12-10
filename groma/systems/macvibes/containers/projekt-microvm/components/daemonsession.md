---
type: C4 Component
title: Daemon-Session
status: stable
groma:
  id: daemonsession
  parent: projekt-microvm
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemon/daemonSession.ts
description: Hält die langlebige Agent-SDK-Session und führt Turns aus; Abbruch per SDK-Interrupt, ohne den Prozess zu beenden.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/agent/daemon/daemonSession.ts](../../../../../../apps/server/src/agent/daemon/daemonSession.ts) | [Projekt-Workspace](projekt-workspace.md "projekt-workspace") | Ändert Projektdateien | Claude Code über das Agent SDK |
| [apps/server/src/agent/daemon/daemonSession.ts](../../../../../../apps/server/src/agent/daemon/daemonSession.ts) | [apps/server/src/http/egressProxy.ts](../../../../../../apps/server/src/http/egressProxy.ts) | Greift aufs Internet zu | HTTPS_PROXY, CONNECT |
