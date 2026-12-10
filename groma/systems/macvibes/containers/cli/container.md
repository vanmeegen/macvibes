---
type: C4 Container
title: Betriebs-CLI
status: stable
groma:
  id: cli
  parent: macvibes
  technology: Bun-TypeScript-Skripte
description: 'Werkzeuge für den Betreiber: Setup, Doctor, Dev-Start, Shutdown und Baseline-Bau.'
---

Plattformneutrale Bun-Skripte unter `scripts/` und `apps/server/scripts/`, gebündelt hinter dem Kommando `macvibes`. Sie prüfen die Umgebung, schreiben die `.env`, starten und beenden Web und Server und bauen die Template-Baselines, ohne die keine Projekt-VM bootet.
