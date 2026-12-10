---
type: C4 Component
title: Fake-Runner
status: stable
groma:
  id: fakerunner
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/agent/fakeRunner.ts
      symbol: FakeAgentRunner
description: Deterministischer Agent für Tests und E2E, der den Prompt als Wort-Stream zurückgibt.
---
