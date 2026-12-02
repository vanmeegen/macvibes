---
type: C4 Component
title: VM-Supervisor-Konfiguration
status: stable
groma:
  id: vmservices
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/vmServices.ts
description: Erzeugt die Konfiguration für tini und monit, die in der VM Dev-Server und Agent-Daemon starten und überwachen.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/sandbox/vmServices.ts](../../../../../../apps/server/src/sandbox/vmServices.ts) | [In-VM-Supervisor](../../projekt-microvm/components/in-vm-supervisor.md "in-vm-supervisor") | Liefert die Konfiguration | Datei im VM-Mount |
