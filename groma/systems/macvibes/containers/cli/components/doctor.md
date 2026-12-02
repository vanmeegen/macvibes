---
type: C4 Component
title: Doctor
status: stable
groma:
  id: doctor
  parent: cli
  code:
    - scanner: typescript
      file: scripts/lib/doctor.ts
    - scanner: typescript
      file: scripts/lib/doctorState.ts
description: Prüft die Voraussetzungen (Bun-Pin, msb, Ports, Virtualisierung) und erzeugt daraus einen Report.
---
