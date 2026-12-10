---
type: C4 System
title: Caddy
status: stable
groma:
  id: caddy
  technology: Caddy, lokale CA
---

Terminiert TLS im LAN vor den unveränderten http-Backends des Servers, damit Browser einen Secure Context bekommen (Mikrofon). Port 443 führt zur App und API, Port 8443 zum Preview-Gateway.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [Caddy](caddy.md "caddy") | [apps/server/src/http/requestRouter.ts](../../apps/server/src/http/requestRouter.ts) | Leitet App und API weiter | HTTP, WebSocket |
| [Caddy](caddy.md "caddy") | [apps/server/src/http/previewGateway.ts](../../apps/server/src/http/previewGateway.ts) | Leitet Previews weiter | HTTP, WebSocket |
