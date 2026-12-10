---
type: C4 Component
title: Spracherkennung
status: stable
groma:
  id: transcriber
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/speech/transcriber.ts
  technology: Web Speech API
description: Browser-lokale Spracherkennung über die Web Speech API; nichts verlässt den Rechner.
---
