---
type: Groma Flow
title: Anwendung bauen und weiterführen (Chat-Turn)
groma:
  id: chat-turn-ausführen
---

Der Entwickler schreibt eine Anweisung; der Server führt sie als Turn im Agent-Daemon der Projekt-VM aus, streamt die Ereignisse zurück und committet das Ergebnis. Eine Nachricht während eines laufenden Turns wird eingereiht. Die VM erreicht das Modell nur über den Credential-Proxy des Hosts. Abgeleitet aus `apps/web/e2e/chat.spec.ts` und dem Live-Walkthrough.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | Schreibt eine Anweisung in den Chat |
| [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | Reicht die Eingabe an das Model |
| [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | [Chat-Store](../systems/macvibes/containers/web/components/chatstore.md "chatstore") | Sendet die Nachricht |
| [Chat-Store](../systems/macvibes/containers/web/components/chatstore.md "chatstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation und abonniert den Ereignisstrom |
| [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | [Request-Router](../systems/macvibes/containers/server/components/requestrouter.md "requestrouter") | Ruft die GraphQL-API auf |
| [Request-Router](../systems/macvibes/containers/server/components/requestrouter.md "requestrouter") | [GraphQL-Yoga-App](../systems/macvibes/containers/server/components/createappyoga.md "createappyoga") | Übergibt die Anfrage |
| [Chat-Schema](../systems/macvibes/containers/server/components/chatschema.md "chatschema") | [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | Sendet die Nachricht über die Projekt-Sitzung |
| [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | [Sandbox-Manager](../systems/macvibes/containers/server/components/sandboxmanager.md "sandboxmanager") | Stellt sicher, dass die Sandbox läuft |
| [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | Reiht den Turn für das Projekt ein |
| [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | [Agent-Runner-Vertrag](../systems/macvibes/containers/server/components/agent-runner.md "agent-runner") | Startet den Turn |
| [Daemon-Runner](../systems/macvibes/containers/server/components/daemonrunner.md "daemonrunner") | [Agent-Gateway](../systems/macvibes/containers/server/components/agentgateway.md "agentgateway") | Sendet das Turn-Kommando an den Daemon der Projekt-VM |
| [Daemon-Start](../systems/macvibes/containers/projekt-microvm/components/daemon-main.md "daemon-main") | [Credential-Proxy](../systems/macvibes/containers/server/components/anthropicproxy.md "anthropicproxy") | Der Agent ruft das Modell über den Host auf |
| [Credential-Proxy](../systems/macvibes/containers/server/components/anthropicproxy.md "anthropicproxy") | [Claude API](../externals/claude-api.md "claude-api") | Setzt den Token und leitet weiter |
| [Daemon-Session](../systems/macvibes/containers/projekt-microvm/components/daemonsession.md "daemonsession") | [Projekt-Workspace](../systems/macvibes/containers/projekt-microvm/components/projekt-workspace.md "projekt-workspace") | Der Agent ändert die Projektdateien |
| [Dev-Server der Projekt-App](../systems/macvibes/containers/projekt-microvm/components/dev-server-der-projekt-app.md "dev-server-der-projekt-app") | [Projekt-Workspace](../systems/macvibes/containers/projekt-microvm/components/projekt-workspace.md "projekt-workspace") | Der Dev-Server lädt die Änderung, die Preview aktualisiert sich |
| [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | [Chat-Ereignisbus](../systems/macvibes/containers/server/components/chateventbus.md "chateventbus") | Verteilt die Ereignisse an die Subscription |
| [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | [Chat-Nachrichtenspeicher](../systems/macvibes/containers/server/components/chatmessagestore.md "chatmessagestore") | Speichert die Nachrichten |
| [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | [Auto-Commit-Service](../systems/macvibes/containers/server/components/autocommitservice.md "autocommitservice") | Committet den Workspace nach dem Turn |
| [Auto-Commit-Service](../systems/macvibes/containers/server/components/autocommitservice.md "autocommitservice") | [Git-Service](../systems/macvibes/containers/server/components/gitservice.md "gitservice") | Schreibt den Commit in den Projekt-Branch |
