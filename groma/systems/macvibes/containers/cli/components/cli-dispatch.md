---
type: C4 Component
title: macvibes-Kommando
status: stable
groma:
  id: cli-dispatch
  parent: cli
  code:
    - scanner: typescript
      file: scripts/cli.ts
    - scanner: typescript
      file: scripts/lib/cli.ts
description: Dünne Schale, die Unterbefehle wie doctor, setup, dev und start als Subprozesse der bestehenden Skripte ausführt.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [scripts/cli.ts](../../../../../../scripts/cli.ts) | [scripts/setup.ts](../../../../../../scripts/setup.ts) | Startet das Setup | Subprozess |
| [scripts/cli.ts](../../../../../../scripts/cli.ts) | [scripts/dev.ts](../../../../../../scripts/dev.ts) | Startet Web und Server | Subprozess |
