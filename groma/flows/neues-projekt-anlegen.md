---
type: Groma Flow
title: Neues Projekt anlegen
groma:
  id: neues-projekt-anlegen
---

Der Entwickler wählt eine Vorlage und einen Namen; der Server legt Datenbankeintrag, Projekt-Branch und Workspace an. Doppelte Namen desselben Benutzers werden abgelehnt. Abgeleitet aus `apps/web/e2e/projects.spec.ts`.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Projekt-Seite](../systems/macvibes/containers/web/components/projectspage.md "projectspage") | Öffnet den Dialog für ein neues Projekt |
| [Projekt-Seite](../systems/macvibes/containers/web/components/projectspage.md "projectspage") | [Neues-Projekt-Model](../systems/macvibes/containers/web/components/createprojectmodel.md "createprojectmodel") | Zeigt die Vorlagen zur Auswahl |
| [Neues-Projekt-Model](../systems/macvibes/containers/web/components/createprojectmodel.md "createprojectmodel") | [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | Übergibt Vorlage und Namen |
| [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation |
| [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | [Request-Router](../systems/macvibes/containers/server/components/requestrouter.md "requestrouter") | Ruft die GraphQL-API auf |
| [Projekt-Schema](../systems/macvibes/containers/server/components/projectsschema.md "projectsschema") | [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | Legt das Projekt an |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Template-Service](../systems/macvibes/containers/server/components/templatesservice.md "templatesservice") | Prüft die gewählte Vorlage |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Git-Service](../systems/macvibes/containers/server/components/gitservice.md "gitservice") | Legt den Orphan-Branch des Projekts im Bare-Repo an |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Workspace-Service](../systems/macvibes/containers/server/components/workspaceservice.md "workspaceservice") | Legt den Workspace auf dem Projekt-Volume an |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Datenbank-Client](../systems/macvibes/containers/server/components/db-client.md "db-client") | Speichert das Projekt |
