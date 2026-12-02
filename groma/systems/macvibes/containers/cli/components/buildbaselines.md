---
type: C4 Component
title: Baseline-Bau
status: stable
groma:
  id: buildbaselines
  parent: cli
  code:
    - scanner: typescript
      file: apps/server/scripts/buildBaselines.ts
description: Baut pro Template einen eingefrorenen MicroVM-Snapshot mit installierten Abhängigkeiten, Agent SDK und Supervisor.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/scripts/buildBaselines.ts](../../../../../../apps/server/scripts/buildBaselines.ts) | [apps/server/src/sandbox/baselineService.ts](../../../../../../apps/server/src/sandbox/baselineService.ts) | Baut Baselines | Funktionsaufruf |
