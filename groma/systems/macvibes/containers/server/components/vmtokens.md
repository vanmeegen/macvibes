---
type: C4 Component
title: VM-Tokens
status: stable
groma:
  id: vmtokens
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/core/vmTokens.ts
description: Ein Token pro Sandbox für Credential-Proxy, Egress-Proxy und Agent-Gateway statt eines gemeinsamen Geheimnisses.
---
