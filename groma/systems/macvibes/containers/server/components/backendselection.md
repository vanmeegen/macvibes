---
type: C4 Component
title: Backend-Auswahl
status: stable
groma:
  id: backendselection
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/sandbox/backendSelection.ts
description: Entscheidet beim Start die Kombination aus Sandbox-Provider und Agent-Transport, inklusive Sicherheitsregel für den Fallback.
---
