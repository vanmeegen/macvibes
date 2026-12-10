---
type: C4 Component
title: Preview-Gateway
status: stable
groma:
  id: previewgateway
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/previewGateway.ts
description: Reverse-Proxy auf einem festen Port und einziger Weg zu den Previews; erzwingt die Session-Prüfung.
---

Jede Preview läuft auf einem dynamischen Port, der nur an 127.0.0.1 gebunden ist. Das Gateway routet per Referer oder Cookie zur richtigen VM, reicht HTTP und den HMR-WebSocket durch und entfernt das Session-Cookie auf dem Weg in die VM.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/previewGateway.ts](../../../../../../apps/server/src/http/previewGateway.ts) | [Dev-Server der Projekt-App](../../projekt-microvm/components/dev-server-der-projekt-app.md "dev-server-der-projekt-app") | Reicht Preview-Anfragen durch | HTTP und HMR-WebSocket |
