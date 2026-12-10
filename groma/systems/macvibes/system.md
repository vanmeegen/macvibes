---
type: C4 System
title: macvibes
status: stable
groma:
  id: macvibes
description: 'Lokale Vibe-Coding-Plattform: Chat mit einem Coding-Agenten, der pro Projekt isoliert in einer MicroVM arbeitet, mit Live-Preview.'
---

Ein Entwickler legt ein Projekt aus einer Vorlage an und beschreibt im Chat, was gebaut werden soll. Der Agent (Claude Code über das Agent SDK) arbeitet in der MicroVM des Projekts; jeder Turn wird automatisch in einen eigenen Branch eines lokalen Bare-Repos committet. Die VM sieht nie einen API-Token: alle Modellaufrufe laufen über den Credential-Proxy des Hosts.

Laufzeit-Bausteine: die Web-App im Browser, der Server als Host-Prozess und je geöffnetem Projekt eine Projekt-MicroVM mit Supervisor, Dev-Server und Agent-Daemon. Dazu kommen die Betriebs-CLI und der optionale LiteLLM-Bridge-Starter. Der Server besitzt die SQLite-Datenbank, das Bare-Repo `macvibes-apps.git` und die Projekt-Volumes unter dem macvibes-Home. Im LAN terminiert Caddy TLS vor dem Server.
