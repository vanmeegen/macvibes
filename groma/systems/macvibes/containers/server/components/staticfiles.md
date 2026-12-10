---
type: C4 Component
title: Statische Dateien
status: stable
groma:
  id: staticfiles
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/staticFiles.ts
      symbol: serveWebUi
description: Liefert das gebaute Web-UI aus, damit der Zugriff im LAN ohne Vite-Dev-Server funktioniert.
---
