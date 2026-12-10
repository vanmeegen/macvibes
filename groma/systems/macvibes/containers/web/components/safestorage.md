---
type: C4 Component
title: Sicherer Speicherzugriff
status: stable
groma:
  id: safestorage
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/models/safeStorage.ts
description: Kapselt den Browser-Storage für Einstellungen, sodass ein Fehler die App nicht stört.
---
