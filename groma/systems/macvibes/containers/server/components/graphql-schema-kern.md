---
type: C4 Component
title: Schema-Kern
status: stable
groma:
  id: graphql-schema-kern
  parent: server
  code:
    - scanner: typescript
      file: apps/server/src/schema/index.ts
      symbol: schema
    - scanner: typescript
      file: apps/server/src/schema/builder.ts
    - scanner: typescript
      file: apps/server/src/schema/types.ts
  technology: Pothos
description: Pothos-Builder, gemeinsame Typen und die Wurzeltypen des GraphQL-Schemas.
---
