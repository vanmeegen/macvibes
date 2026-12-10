---
type: C4 Component
title: Projekt-Seite
status: stable
groma:
  id: projectspage
  parent: web
  code:
    - scanner: react
      file: apps/web/src/pages/ProjectsPage.tsx
    - scanner: typescript
      file: apps/web/src/pages/ProjectsPage.tsx
      symbol: ProjectsPage
    - scanner: react
      file: apps/web/src/pages/projects/CreateProjectDialog.tsx
    - scanner: typescript
      file: apps/web/src/pages/projects/CreateProjectDialog.tsx
      symbol: CreateProjectDialog
    - scanner: react
      file: apps/web/src/pages/projects/DeleteConfirmDialog.tsx
    - scanner: typescript
      file: apps/web/src/pages/projects/DeleteConfirmDialog.tsx
      symbol: DeleteConfirmDialog
    - scanner: react
      file: apps/web/src/pages/projects/NameDialog.tsx
    - scanner: typescript
      file: apps/web/src/pages/projects/NameDialog.tsx
    - scanner: react
      file: apps/web/src/pages/projects/ProjectCard.tsx
    - scanner: typescript
      file: apps/web/src/pages/projects/ProjectCard.tsx
      symbol: ProjectCard
description: Projektliste mit Karten und den Dialogen zum Anlegen, Benennen und Löschen.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/pages/ProjectsPage.tsx](../../../../../../apps/web/src/pages/ProjectsPage.tsx) | [apps/web/src/models/ProjectsStore.ts](../../../../../../apps/web/src/models/ProjectsStore.ts) | Zeigt und ändert Projekte | Funktionsaufruf |
| [apps/web/src/pages/ProjectsPage.tsx](../../../../../../apps/web/src/pages/ProjectsPage.tsx) | [apps/web/src/models/CreateProjectModel.ts](../../../../../../apps/web/src/models/CreateProjectModel.ts) | Öffnet den Anlegen-Dialog | Funktionsaufruf |
