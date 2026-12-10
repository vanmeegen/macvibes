---
type: C4 Component
title: Server-Start
status: stable
groma:
  id: server-start
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/index.ts
description: 'Einstieg des Host-Prozesses: lädt die Konfiguration, verdrahtet alle Dienste und startet HTTP-Server, Gateways und Proxys.'
---
