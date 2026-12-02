---
type: C4 Component
title: Agent-Gateway
status: stable
groma:
  id: agentgateway
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/agentGateway.ts
description: WebSocket-Gegenstelle auf dem Host, bei der sich die Daemons der VMs mit ihrem Token anmelden.
---

Die Verbindung wird immer von der VM aus aufgebaut; es gibt kein Port-Forwarding in die VM. Turn-Kommandos und Ereignisse laufen über die stehende Verbindung, ein Heartbeat erkennt stille Abbrüche.
