---
type: C4 Component
title: Daemon-Start
status: stable
groma:
  id: daemon-main
  parent: projekt-microvm
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemon/main.ts
description: Verdrahtet Agent-SDK-Session, Gateway-Verbindung und Preview-Status-Meldung beim Start in der VM.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/agent/daemon/main.ts](../../../../../../apps/server/src/agent/daemon/main.ts) | [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | Ruft Modelle auf | HTTP über das Agent SDK |
