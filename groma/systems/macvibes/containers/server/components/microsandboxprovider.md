---
type: C4 Component
title: MicroVM-Provider
status: stable
groma:
  id: microsandboxprovider
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/microsandboxProvider.ts
  technology: microsandbox
description: Startet echte MicroVMs über microsandbox, als Fork des Template-Baseline-Snapshots.
---

Forkt beim Start den Baseline-Snapshot der Vorlage, mountet Workspace-Volume und Daemon-Bundle, bindet den Preview-Port nur an 127.0.0.1 und gibt der VM eine eigene Idle-Frist als Auffangnetz für verwaiste Sandboxes (ADR 0003).

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/sandbox/microsandboxProvider.ts](../../../../../../apps/server/src/sandbox/microsandboxProvider.ts) | [apps/server/src/sandbox/msbClient.ts](../../../../../../apps/server/src/sandbox/msbClient.ts) | Steuert MicroVMs | Funktionsaufruf |
| [apps/server/src/sandbox/microsandboxProvider.ts](../../../../../../apps/server/src/sandbox/microsandboxProvider.ts) | [apps/server/src/sandbox/baselineService.ts](../../../../../../apps/server/src/sandbox/baselineService.ts) | Nutzt Baseline-Snapshots | Funktionsaufruf |
| [apps/server/src/sandbox/microsandboxProvider.ts](../../../../../../apps/server/src/sandbox/microsandboxProvider.ts) | [apps/server/src/sandbox/vmServices.ts](../../../../../../apps/server/src/sandbox/vmServices.ts) | Erzeugt Supervisor-Konfiguration | Funktionsaufruf |
