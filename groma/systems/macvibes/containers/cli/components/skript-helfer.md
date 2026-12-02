---
type: C4 Component
title: Skript-Helfer
status: stable
groma:
  id: skript-helfer
  parent: cli
  code:
    - scanner: typescript
      file: scripts/lib/env.ts
    - scanner: typescript
      file: scripts/lib/ports.ts
    - scanner: typescript
      file: scripts/lib/prozesse.ts
description: 'Gemeinsame Helfer der Skripte: Env-Werte mit Datei-Fallback, Port-Konfiguration, Prozess-Suche und -Beendigung.'
---
