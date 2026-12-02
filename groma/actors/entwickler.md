---
type: C4 Actor
title: Entwickler
status: stable
groma:
  id: entwickler
---

Baut Web-Anwendungen, indem er im Chat beschreibt, was der Agent umsetzen soll, und das Ergebnis in der Live-Preview prüft.

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [Entwickler](entwickler.md "entwickler") | [apps/web/src/pages/ProjectsPage.tsx](../../apps/web/src/pages/ProjectsPage.tsx) | Verwaltet Projekte | Browser |
| [Entwickler](entwickler.md "entwickler") | [apps/web/src/pages/ChatPage.tsx](../../apps/web/src/pages/ChatPage.tsx) | Beauftragt den Agenten | Browser |
| [Entwickler](entwickler.md "entwickler") | [apps/web/src/pages/LoginPage.tsx](../../apps/web/src/pages/LoginPage.tsx) | Registriert und meldet sich an | Browser |
