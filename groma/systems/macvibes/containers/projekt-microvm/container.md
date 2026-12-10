---
type: C4 Container
title: Projekt-MicroVM
status: draft
groma:
  id: projekt-microvm
  parent: macvibes
  technology: microsandbox-MicroVM, Bun, tini, monit, Claude Agent SDK
description: 'Isolierte, nicht vertrauenswürdige Laufzeit eines Projekts: Supervisor, Dev-Server und Agent-Daemon.'
---

Jedes geöffnete Projekt läuft in einer eigenen MicroVM, die als Fork des Baseline-Snapshots seiner Vorlage startet. PID 1 ist ein Supervisor aus tini und monit; er startet und überwacht zwei Dienste: den Dev-Server der Projekt-App und den Agent-Daemon. Der Agent arbeitet mit `bypassPermissions`, deshalb gilt die VM als untrusted.

Genau vier Kanäle kreuzen die Vertrauensgrenze, alle über bewachte Ränder des Hosts: das Preview-Gateway (herein, zum Dev-Server), das Agent-Gateway (die VM wählt sich aus), der Credential-Proxy (Modellaufrufe, der Token bleibt auf dem Host) und der Egress-Proxy (einziger Weg ins Internet). Die VM hat keine weiteren Port-Weiterleitungen.

Der Workspace liegt auf dem Projekt-Volume des Hosts und überlebt Neustarts; `node_modules` liegt auf der flüchtigen Fork-Platte und wird beim Start aus `bun.lock` nachgezogen (ADR 0002). Eine Idle-Frist in der VM selbst beendet verwaiste Sandboxes (ADR 0003).

Hinweis zur Karte: Der Container ist als Entwurf gestrichelt, weil groma Container nur aus Startdeklarationen erkennt. Er existiert und ist produktiv. Supervisor, Dev-Server und Workspace sind als virtuelle Bausteine eingetragen, weil ihr Code nicht in diesem Repo liegt.
