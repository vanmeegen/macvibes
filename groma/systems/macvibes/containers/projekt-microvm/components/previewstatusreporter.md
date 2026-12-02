---
type: C4 Component
title: Preview-Status-Melder
status: stable
groma:
  id: previewstatusreporter
  parent: projekt-microvm
  code:
    - scanner: typescript
      file: apps/server/src/agent/daemon/previewStatusReporter.ts
description: Liest den monit-Status in der VM und pusht ihn über die WebSocket-Verbindung an den Host (ADR 0001).
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/agent/daemon/previewStatusReporter.ts](../../../../../../apps/server/src/agent/daemon/previewStatusReporter.ts) | [apps/server/src/agent/agentGateway.ts](../../../../../../apps/server/src/agent/agentGateway.ts) | Meldet Preview-Status | WebSocket |
| [apps/server/src/agent/daemon/previewStatusReporter.ts](../../../../../../apps/server/src/agent/daemon/previewStatusReporter.ts) | [In-VM-Supervisor](in-vm-supervisor.md "in-vm-supervisor") | Liest den Dienststatus | HTTP auf localhost |
