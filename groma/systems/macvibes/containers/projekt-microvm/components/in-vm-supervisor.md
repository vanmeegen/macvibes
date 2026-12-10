---
type: C4 Component
title: In-VM-Supervisor
description: 'PID 1 der VM: tini als Reaper und monit, das Dev-Server und Agent-Daemon startet, überwacht und neu startet.'
status: stable
groma:
  id: in-vm-supervisor
  parent: projekt-microvm
  technology: tini, monit
---

Die Konfiguration erzeugt der Server (VM-Supervisor-Konfiguration). monit wartet in der Startphase geduldig auf den Port, startet abgestürzte Dienste neu und gibt nach fünf Neustarts in vierzig Zyklen auf; das entspricht dem Preview-Status `failed`. Es gibt keinen Watchdog auf dem Host.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [In-VM-Supervisor](in-vm-supervisor.md "in-vm-supervisor") | [Dev-Server der Projekt-App](dev-server-der-projekt-app.md "dev-server-der-projekt-app") | Startet und überwacht | monit |
| [In-VM-Supervisor](in-vm-supervisor.md "in-vm-supervisor") | [apps/server/src/agent/daemon/main.ts](../../../../../../apps/server/src/agent/daemon/main.ts) | Startet und überwacht | monit |
