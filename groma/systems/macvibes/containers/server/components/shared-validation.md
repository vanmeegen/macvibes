---
type: C4 Component
title: 'Shared: Validierung'
status: stable
groma:
  id: shared-validation
  parent: server
  code:
    - scanner: typescript
      file: packages/shared/src/validation/auth.ts
    - scanner: typescript
      file: packages/shared/src/validation/templates.ts
  technology: Zod
description: Zod-Schemas für Anmeldung und Vorlagen, serverseitig maßgeblich.
---
