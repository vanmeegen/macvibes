---
type: C4 Component
title: Template-Service
status: stable
groma:
  id: templatesservice
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/services/templatesService.ts
description: Liest templates.json bei jedem Aufruf frisch und liefert die vorhandenen Projekt-Vorlagen.
---
