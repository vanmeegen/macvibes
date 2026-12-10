---
type: C4 Component
title: GraphQL-Client
status: stable
groma:
  id: graphql-client
  parent: web
  code:
    - scanner: typescript
      file: apps/web/src/api/graphqlClient.ts
      symbol: gqlRequest
    - scanner: typescript
      file: apps/web/src/api/errors.ts
      symbol: toErrorMessage
    - scanner: typescript
      file: apps/web/src/api/types.ts
description: Schlanker Client für Queries, Mutations und Subscriptions samt Fehler- und Typdefinitionen.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/api/graphqlClient.ts](../../../../../../apps/web/src/api/graphqlClient.ts) | [apps/server/src/http/requestRouter.ts](../../../../../../apps/server/src/http/requestRouter.ts) | Ruft die API auf | GraphQL über HTTP |
