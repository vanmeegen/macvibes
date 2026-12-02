---
type: C4 Component
title: Gateway-Verbindung
status: stable
groma:
  id: gatewayconnection
  parent: projekt-microvm
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemon/gatewayConnection.ts
description: 'Ausgehende WebSocket-Verbindung zum Host: Anmeldung mit Token, Heartbeat und Reconnect.'
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/agent/daemon/gatewayConnection.ts](../../../../../../apps/server/src/agent/daemon/gatewayConnection.ts) | [apps/server/src/agent/agentGateway.ts](../../../../../../apps/server/src/agent/agentGateway.ts) | Meldet sich an | WebSocket, ausgehend aus der VM |
