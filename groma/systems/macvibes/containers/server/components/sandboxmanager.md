---
type: C4 Component
title: Sandbox-Manager
status: stable
groma:
  id: sandboxmanager
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/sandboxManager.ts
description: 'Lebenszyklus der Projekt-Sandboxes: Start, Grace-Zeit, Idle-Stopp und LRU-Verdrängung.'
---

Arbeitet gegen das Provider-Interface und kennt die konkrete Isolation nicht. Die Services sprechen ihn nur über eine strukturell passende Lebenszyklus-Schnittstelle an (ensureRunning, stop, forget), ohne die Sandbox-Schicht zu importieren. Vor dem Stoppen einer Sandbox löst er den Auto-Commit aus.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/sandbox/sandboxManager.ts](../../../../../../apps/server/src/sandbox/sandboxManager.ts) | [apps/server/src/sandbox/provider.ts](../../../../../../apps/server/src/sandbox/provider.ts) | Startet und stoppt Sandboxes | Funktionsaufruf |
| [apps/server/src/sandbox/sandboxManager.ts](../../../../../../apps/server/src/sandbox/sandboxManager.ts) | [apps/server/src/services/autoCommitService.ts](../../../../../../apps/server/src/services/autoCommitService.ts) | Sichert vor dem Stopp | Hook, in index.ts verdrahtet |
