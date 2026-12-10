---
type: C4 Container
title: Server
status: stable
groma:
  id: server
  parent: macvibes
  technology: Bun, GraphQL Yoga, Pothos, Drizzle, SQLite
description: 'Host-Prozess: GraphQL-API, Chat-Turns, Sandbox-Lebenszyklus sowie Proxys und Gateways für die VMs.'
---

Ein Bun-Prozess auf dem Host. Er nimmt GraphQL-Anfragen der Web-App an, steuert die Projekt-Sandboxes, führt Chat-Turns über den Agent-Daemon aus und committet jeden Turn. Für die untrusted VMs stellt er drei Zugänge bereit: das Agent-Gateway (WebSocket, die VM wählt sich aus), den Credential-Proxy zur Claude API und den Egress-Proxy. Das Preview-Gateway auf einem festen Port ist der einzige Weg zu den Previews.

Die Gruppen entsprechen den Schichten, die das Architektur-Gate in `oxlint.config.ts` erzwingt: Core, Preview-Vokabular und Datenbank als Basis, darüber Sandbox und Agent als Geschwister, dann Services, GraphQL-Schema und HTTP. Der Server besitzt die SQLite-Datenbank, das Bare-Repo mit einem Orphan-Branch pro Projekt und die Projekt-Volumes.
