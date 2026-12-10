---
type: Groma Flow
title: Laufenden Turn stoppen
groma:
  id: laufenden-turn-stoppen
---

Der Stop-Button bricht einen laufenden Turn sauber ab: der Daemon ruft den Interrupt des Agent SDK auf, Prozess und Session bleiben erhalten. Abgeleitet aus `apps/web/e2e/chat.spec.ts`.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | Drückt den Stop-Button |
| [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | [Chat-Store](../systems/macvibes/containers/web/components/chatstore.md "chatstore") | Löst den Stopp aus |
| [Chat-Store](../systems/macvibes/containers/web/components/chatstore.md "chatstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation |
| [Chat-Schema](../systems/macvibes/containers/server/components/chatschema.md "chatschema") | [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | Stoppt den Turn |
| [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | [Agent-Runner-Vertrag](../systems/macvibes/containers/server/components/agent-runner.md "agent-runner") | Bricht den laufenden Turn ab |
| [Daemon-Runner](../systems/macvibes/containers/server/components/daemonrunner.md "daemonrunner") | [Agent-Gateway](../systems/macvibes/containers/server/components/agentgateway.md "agentgateway") | Sendet den Interrupt an den Daemon |
