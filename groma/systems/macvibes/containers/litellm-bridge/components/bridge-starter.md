---
type: C4 Component
title: Bridge-Starter
status: stable
groma:
  id: bridge-starter
  parent: litellm-bridge
  code:
    - scanner: typescript
      file: apps/server/local-router/run.ts
    - scanner: typescript
      file: apps/server/local-router/bridgePort.ts
    - scanner: typescript
      file: apps/server/local-router/configPath.ts
description: Legt bei Bedarf die Python-venv an und startet LiteLLM auf dem konfigurierten Port.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/server/local-router/run.ts](../../../../../../apps/server/local-router/run.ts) | [LiteLLM](../../../../../externals/litellm.md "litellm") | Startet LiteLLM | Prozess |
