---
type: C4 Component
title: First-Run-Setup
status: stable
groma:
  id: setup
  parent: cli
  code:
    - scanner: typescript
      file: scripts/setup.ts
    - scanner: typescript
      file: scripts/lib/setup.ts
    - scanner: typescript
      file: scripts/lib/modelCatalog.ts
    - scanner: typescript
      file: scripts/lib/providerProbe.ts
    - scanner: typescript
      file: scripts/lib/providerWiring.ts
description: 'Geführtes Setup: Doctor, Anbieter-Wahl, Admin-Konto, .env, macvibes-Home und Baselines.'
---

Die interaktive Schale sammelt Eingaben; die Logik (Modellkatalog, Anbieter-Probe, Anbieter-Verdrahtung) liegt in reinen, getesteten Helfern.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [scripts/setup.ts](../../../../../../scripts/setup.ts) | [scripts/lib/doctor.ts](../../../../../../scripts/lib/doctor.ts) | Prüft Voraussetzungen | Funktionsaufruf |
