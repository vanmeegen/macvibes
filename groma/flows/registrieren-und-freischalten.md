---
type: Groma Flow
title: Registrieren und freischalten
groma:
  id: registrieren-und-freischalten
---

Ein neuer Benutzer registriert sich selbst und wird nicht automatisch angemeldet; erst nach der Freischaltung durch einen Administrator klappt der Login. Abgeleitet aus `apps/web/e2e/auth.spec.ts`.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Login-Seite](../systems/macvibes/containers/web/components/loginpage.md "loginpage") | Registriert sich mit Benutzername und Passwort |
| [Login-Seite](../systems/macvibes/containers/web/components/loginpage.md "loginpage") | [Login-Model](../systems/macvibes/containers/web/components/loginmodel.md "loginmodel") | Reicht die Eingaben an das Model |
| [Login-Model](../systems/macvibes/containers/web/components/loginmodel.md "loginmodel") | [Auth-Store](../systems/macvibes/containers/web/components/authstore.md "authstore") | Löst die Registrierung aus |
| [Auth-Store](../systems/macvibes/containers/web/components/authstore.md "authstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation |
| [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | [Request-Router](../systems/macvibes/containers/server/components/requestrouter.md "requestrouter") | Ruft die GraphQL-API auf |
| [Auth-Schema](../systems/macvibes/containers/server/components/authschema.md "authschema") | [Auth-Service](../systems/macvibes/containers/server/components/authservice.md "authservice") | Legt das Konto unfreigeschaltet an |
| [Auth-Service](../systems/macvibes/containers/server/components/authservice.md "authservice") | [Datenbank-Client](../systems/macvibes/containers/server/components/db-client.md "db-client") | Speichert den Benutzer |
| [Administrator](../actors/administrator.md "administrator") | [Admin-Seite](../systems/macvibes/containers/web/components/adminpage.md "adminpage") | Öffnet die Nutzerverwaltung |
| [Admin-Seite](../systems/macvibes/containers/web/components/adminpage.md "adminpage") | [Admin-Benutzer-Store](../systems/macvibes/containers/web/components/adminusersstore.md "adminusersstore") | Wählt das wartende Konto |
| [Admin-Benutzer-Store](../systems/macvibes/containers/web/components/adminusersstore.md "adminusersstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schaltet den Benutzer frei |
