---
type: C4 Component
title: Credential-Proxy
status: stable
groma:
  id: anthropicproxy
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/http/anthropicProxy.ts
description: Leitet Modellaufrufe der VMs an die Claude API weiter und setzt dabei den Token, den die VM nie sieht.
---

Die VM authentifiziert sich mit ihrem Sandbox-Token; erlaubt sind nur die Pfade für Nachrichten, Token-Zählung und Modelle. Der Proxy wählt anhand des Modells im Request das Ziel (Claude API, oMLX oder LiteLLM-Bridge) und setzt dort den Token, den die VM nie sieht.

## Derived relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | [apps/server/src/index.ts](../../../../../../apps/server/src/index.ts) | Invokes supplied callback: verifyToken | typescript |

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | [Claude API](../../../../../externals/claude-api.md "claude-api") | Leitet Modellaufrufe weiter | HTTPS |
| [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | [oMLX](../../../../../externals/omlx.md "omlx") | Leitet lokale Modelle weiter | HTTP |
| [apps/server/src/http/anthropicProxy.ts](../../../../../../apps/server/src/http/anthropicProxy.ts) | [LiteLLM](../../../../../externals/litellm.md "litellm") | Leitet Fremdanbieter weiter | HTTP |
