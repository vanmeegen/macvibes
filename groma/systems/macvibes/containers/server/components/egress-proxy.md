---
type: C4 Component
title: Egress-Proxy
status: stable
groma:
  id: egress-proxy
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/egressProxy.ts
    - scanner: typescript
      file: apps/server/src/http/egressPolicy.ts
description: Kontrolliert ausgehende Verbindungen der VMs anhand einer Ziel-Politik.
---

Einziger Weg aus der VM ins Internet. Die VM bekommt ihn als `HTTPS_PROXY` mit ihrem Sandbox-Token. Für jedes CONNECT löst der Proxy den Zielnamen auf dem Host auf, lehnt ab, sobald eine der Adressen nicht öffentlich ist, und verbindet dann zur geprüften Adresse. So bleiben LAN und Loopback des Hosts für die VM unerreichbar.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/egressProxy.ts](../../../../../../apps/server/src/http/egressProxy.ts) | [apps/server/src/index.ts](../../../../../../apps/server/src/index.ts) | Invokes supplied callback: verifyToken | typescript |

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/egressProxy.ts](../../../../../../apps/server/src/http/egressProxy.ts) | [Öffentliches Internet](../../../../../externals/%C3%B6ffentliches-internet.md "öffentliches-internet") | Verbindet zu geprüften Zielen | TCP nach DNS-Prüfung |
