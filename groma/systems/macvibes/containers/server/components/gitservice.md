---
type: C4 Component
title: Git-Service
status: stable
groma:
  id: gitservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/gitService.ts
description: 'git-Wrapper für das lokale Bare-Repo: ein Orphan-Branch pro Projekt, Commits, gehärtete Aufrufe.'
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/core/gitService.ts](../../../../../../apps/server/src/core/gitService.ts) | [Bare-Repo macvibes-apps](bare-repo-macvibes-apps.md "bare-repo-macvibes-apps") | Schreibt Projekt-Branches | git |
