---
type: Groma Flow
title: Fremdes Projekt kopieren und anpassen
groma:
  id: fremdes-projekt-kopieren-und-anpassen
---

Der Entwickler forkt ein fremdes Projekt; die Kopie gehört ihm selbst und bekommt einen eigenen Branch. Abgeleitet aus `apps/web/e2e/projects.spec.ts`.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Projekt-Seite](../systems/macvibes/containers/web/components/projectspage.md "projectspage") | Wählt Kopieren und Anpassen auf einer fremden Karte |
| [Projekt-Seite](../systems/macvibes/containers/web/components/projectspage.md "projectspage") | [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | Übergibt den neuen Namen |
| [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation |
| [Projekt-Schema](../systems/macvibes/containers/server/components/projectsschema.md "projectsschema") | [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | Kopiert das Projekt |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Git-Service](../systems/macvibes/containers/server/components/gitservice.md "gitservice") | Forkt den Branch des Quellprojekts |
| [Projekt-Service](../systems/macvibes/containers/server/components/projectsservice.md "projectsservice") | [Datenbank-Client](../systems/macvibes/containers/server/components/db-client.md "db-client") | Speichert die Kopie mit neuem Eigentümer |
