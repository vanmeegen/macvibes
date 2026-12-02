---
type: Groma Flow
title: Projekt öffnen und reaktivieren
groma:
  id: projekt-öffnen-und-reaktivieren
---

Beim Öffnen der Chat-Seite startet die Sandbox des Projekts als Fork des Baseline-Snapshots; der Daemon meldet sich beim Host an, ein unbeantworteter Turn wird fortgesetzt und die Preview erscheint, sobald der Dev-Server antwortet. Nach der Grace-Zeit stoppt die Sandbox wieder, vorher wird der Stand committet. Abgeleitet aus `apps/web/e2e/sandbox.spec.ts` und `preview.spec.ts`.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Entwickler](../actors/entwickler.md "entwickler") | [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | Öffnet ein bestehendes Projekt |
| [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | Startet den Lebenszyklus der Seite |
| [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | Betritt das Projekt |
| [Projekt-Store](../systems/macvibes/containers/web/components/projectsstore.md "projectsstore") | [GraphQL-Client](../systems/macvibes/containers/web/components/graphql-client.md "graphql-client") | Schickt die Mutation |
| [Chat-Seiten-Model](../systems/macvibes/containers/web/components/chatpagemodel.md "chatpagemodel") | [Chat-Store](../systems/macvibes/containers/web/components/chatstore.md "chatstore") | Lädt den Verlauf |
| [Projekt-Schema](../systems/macvibes/containers/server/components/projectsschema.md "projectsschema") | [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | Öffnet die Projekt-Sitzung |
| [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | [Sandbox-Manager](../systems/macvibes/containers/server/components/sandboxmanager.md "sandboxmanager") | Stellt sicher, dass die Sandbox läuft |
| [Sandbox-Manager](../systems/macvibes/containers/server/components/sandboxmanager.md "sandboxmanager") | [Sandbox-Provider-Vertrag](../systems/macvibes/containers/server/components/sandbox-provider.md "sandbox-provider") | Startet die Sandbox |
| [MicroVM-Provider](../systems/macvibes/containers/server/components/microsandboxprovider.md "microsandboxprovider") | [Baseline-Service](../systems/macvibes/containers/server/components/baselineservice.md "baselineservice") | Forkt den Baseline-Snapshot der Vorlage |
| [MicroVM-Provider](../systems/macvibes/containers/server/components/microsandboxprovider.md "microsandboxprovider") | [VM-Supervisor-Konfiguration](../systems/macvibes/containers/server/components/vmservices.md "vmservices") | Erzeugt die Supervisor-Konfiguration für Dev-Server und Daemon |
| [MicroVM-Provider](../systems/macvibes/containers/server/components/microsandboxprovider.md "microsandboxprovider") | [microsandbox-Client](../systems/macvibes/containers/server/components/msbclient.md "msbclient") | Bootet die MicroVM |
| [microsandbox-Client](../systems/macvibes/containers/server/components/msbclient.md "msbclient") | [microsandbox](../externals/microsandbox.md "microsandbox") | Erzeugt die VM |
| [In-VM-Supervisor](../systems/macvibes/containers/projekt-microvm/components/in-vm-supervisor.md "in-vm-supervisor") | [Dev-Server der Projekt-App](../systems/macvibes/containers/projekt-microvm/components/dev-server-der-projekt-app.md "dev-server-der-projekt-app") | Startet den Dev-Server, der zuerst fehlende Abhängigkeiten nachzieht |
| [In-VM-Supervisor](../systems/macvibes/containers/projekt-microvm/components/in-vm-supervisor.md "in-vm-supervisor") | [Daemon-Start](../systems/macvibes/containers/projekt-microvm/components/daemon-main.md "daemon-main") | Startet den Agent-Daemon |
| [Gateway-Verbindung](../systems/macvibes/containers/projekt-microvm/components/gatewayconnection.md "gatewayconnection") | [Agent-Gateway](../systems/macvibes/containers/server/components/agentgateway.md "agentgateway") | Der Daemon meldet sich mit seinem Token an |
| [Projekt-Sitzungs-Service](../systems/macvibes/containers/server/components/projectsessionservice.md "projectsessionservice") | [Chat-Service](../systems/macvibes/containers/server/components/chatservice.md "chatservice") | Setzt einen unbeantworteten Turn fort und wärmt die Session vor |
| [Preview-Status-Melder](../systems/macvibes/containers/projekt-microvm/components/previewstatusreporter.md "previewstatusreporter") | [In-VM-Supervisor](../systems/macvibes/containers/projekt-microvm/components/in-vm-supervisor.md "in-vm-supervisor") | Fragt den Dienststatus bei monit ab |
| [Preview-Status-Melder](../systems/macvibes/containers/projekt-microvm/components/previewstatusreporter.md "previewstatusreporter") | [Agent-Gateway](../systems/macvibes/containers/server/components/agentgateway.md "agentgateway") | Meldet, dass der Dev-Server läuft |
| [Chat-Seite](../systems/macvibes/containers/web/components/chatpage.md "chatpage") | [Preview-Gateway](../systems/macvibes/containers/server/components/previewgateway.md "previewgateway") | Lädt die Preview im iframe |
| [Preview-Gateway](../systems/macvibes/containers/server/components/previewgateway.md "previewgateway") | [Dev-Server der Projekt-App](../systems/macvibes/containers/projekt-microvm/components/dev-server-der-projekt-app.md "dev-server-der-projekt-app") | Reicht die Anfrage an den Dev-Server in der VM durch |
| [Sandbox-Manager](../systems/macvibes/containers/server/components/sandboxmanager.md "sandboxmanager") | [Auto-Commit-Service](../systems/macvibes/containers/server/components/autocommitservice.md "autocommitservice") | Sichert den Stand, bevor die Sandbox nach der Grace-Zeit stoppt |
