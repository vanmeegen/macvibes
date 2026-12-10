---
type: C4 Component
title: 'Shared: Node-Helfer'
status: stable
groma:
  id: shared-node
  parent: server
  code:
    - scanner: typescript
      file: packages/shared/src/node/index.ts
    - scanner: typescript
      file: packages/shared/src/node/envFile.ts
      symbol: parseEnvFile
    - scanner: typescript
      file: packages/shared/src/node/fsCapabilities.ts
      symbol: supportsPosixModes
    - scanner: typescript
      file: packages/shared/src/node/hostPaths.ts
      symbol: macvibesHomeDir
description: macvibes-Home, .env-Parser und Dateisystem-Fähigkeiten für Server und Skripte.
---
