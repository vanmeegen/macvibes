---
type: C4 Component
title: Request-Router
status: stable
groma:
  id: requestrouter
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/requestRouter.ts
description: Verteilt eingehende Requests auf GraphQL, statische Dateien und das WebSocket-Upgrade des Agent-Gateways.
---

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | [apps/server/src/index.ts](../../../../../../apps/server/src/index.ts) | Invokes supplied callbacks: graphql, serveStatic, upgradeGateway | typescript |

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | [apps/server/src/http/createAppYoga.ts](../../../../../../apps/server/src/http/createAppYoga.ts) | Übergibt GraphQL-Anfragen | Funktionsaufruf |
| [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | [apps/server/src/agent/agentGateway.ts](../../../../../../apps/server/src/agent/agentGateway.ts) | Übergibt WebSocket-Upgrades | Funktionsaufruf |
| [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | Leitet Modellaufrufe weiter | Funktionsaufruf |
| [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | [apps/server/src/http/staticFiles.ts](../../../../../../apps/server/src/http/staticFiles.ts) | Liefert das Web-UI | Funktionsaufruf |
