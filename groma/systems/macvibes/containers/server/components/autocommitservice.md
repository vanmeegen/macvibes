---
type: C4 Component
title: Auto-Commit-Service
status: stable
groma:
  id: autocommitservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/autoCommitService.ts
description: Committet den Workspace nach jedem Turn und vor dem Stoppen einer Sandbox, mit einer Kurzfassung der Anweisung als Message.
---

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/autoCommitService.ts](../../../../../../apps/server/src/services/autoCommitService.ts) | [apps/server/src/index.ts](../../../../../../apps/server/src/index.ts) | Invokes supplied callback: postError | typescript |

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/services/autoCommitService.ts](../../../../../../apps/server/src/services/autoCommitService.ts) | [apps/server/src/core/gitService.ts](../../../../../../apps/server/src/core/gitService.ts) | Committet den Workspace | git |
| [apps/server/src/services/autoCommitService.ts](../../../../../../apps/server/src/services/autoCommitService.ts) | [Projekt-Workspace](../../projekt-microvm/components/projekt-workspace.md "projekt-workspace") | Sichert den Stand | git auf dem Projekt-Volume |
