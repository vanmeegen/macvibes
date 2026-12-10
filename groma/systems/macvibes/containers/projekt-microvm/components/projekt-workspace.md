---
type: C4 Component
title: Projekt-Workspace
description: Arbeitsverzeichnis des Projekts unter /work, gespeichert auf dem Projekt-Volume des Hosts.
status: stable
groma:
  id: projekt-workspace
  parent: projekt-microvm
  technology: Volume-Mount
---

Agent und Dev-Server arbeiten auf denselben Dateien. Der Host committet den Stand nach jedem Turn und vor jedem Sandbox-Stopp in den Projekt-Branch.
