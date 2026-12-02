---
type: C4 Component
title: App-Rahmen
status: stable
groma:
  id: app-shell
  parent: web
  code:
    - scanner: react
      file: apps/web/src/App.tsx
    - scanner: typescript
      file: apps/web/src/App.tsx
      symbol: App
    - scanner: react
      file: apps/web/src/main.tsx
    - scanner: typescript
      file: apps/web/src/main.tsx
    - scanner: typescript
      file: apps/web/src/theme.ts
      symbol: theme
description: Einstieg, Routing zwischen den Seiten und das MUI-Theme.
---
