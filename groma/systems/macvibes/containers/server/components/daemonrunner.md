---
type: C4 Component
title: Daemon-Runner
status: stable
groma:
  id: daemonrunner
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemonRunner.ts
description: 'Produktivpfad: führt Turns über das Agent-Gateway im Daemon der Projekt-VM aus.'
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/agent/daemonRunner.ts](../../../../../../apps/server/src/agent/daemonRunner.ts) | [apps/server/src/agent/agentGateway.ts](../../../../../../apps/server/src/agent/agentGateway.ts) | Sendet Turn-Kommandos | Funktionsaufruf |
