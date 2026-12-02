---
type: C4 Container
title: Web-App
status: stable
groma:
  id: web
  parent: macvibes
  technology: React, MobX, MUI, Vite
description: 'Browser-Oberfläche: Login, Projektliste, Chat mit Live-Preview und Benutzerverwaltung.'
---

Presentation-Model-Pattern: Seiten sind logikfrei, alle Logik liegt in MobX-Stores. Die App spricht ausschließlich GraphQL mit dem Server, den Chat-Stream über Subscriptions. Die Preview eines Projekts läuft in einem iframe, das über das Preview-Gateway des Servers geladen wird und so eine eigene Origin behält.
