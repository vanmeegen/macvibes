---
type: C4 Component
title: Dev-Server der Projekt-App
description: Führt die vom Agenten gebaute Anwendung aus und liefert die Live-Preview.
status: stable
groma:
  id: dev-server-der-projekt-app
  parent: projekt-microvm
  technology: Bun, je nach Vorlage Vite
---

Der einzige Vertrag zur Vorlage sind `devCommand`, `previewPort` und die PORT-Umgebung aus `templates.json`. Der Preview-Port ist auf dem Host nur an 127.0.0.1 gebunden und nur über das Preview-Gateway erreichbar. Vor dem Start zieht `devserver-run.sh` fehlende Abhängigkeiten per `bun install` nach.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [Dev-Server der Projekt-App](dev-server-der-projekt-app.md "dev-server-der-projekt-app") | [Projekt-Workspace](projekt-workspace.md "projekt-workspace") | Führt die App aus | Dateisystem |
| [Dev-Server der Projekt-App](dev-server-der-projekt-app.md "dev-server-der-projekt-app") | [apps/server/src/http/egressProxy.ts](../../../../../../apps/server/src/http/egressProxy.ts) | Lädt Abhängigkeiten | HTTPS_PROXY, CONNECT |
