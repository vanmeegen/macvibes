---
type: C4 Container
title: LiteLLM-Bridge-Starter
status: stable
groma:
  id: litellm-bridge
  parent: macvibes
  technology: Bun-Skript, Python-venv mit LiteLLM
description: Startet die optionale LiteLLM-Bridge, die OpenAI-kompatible Anbieter hinter einem Anthropic-Endpunkt bereitstellt.
---

Der Server ruft den Starter automatisch auf, sobald eine `litellm.yaml` existiert; `bun run router` startet ihn von Hand. Die Python-Umgebung liegt außerhalb des Repos unter `~/macvibes/local-router-venv`. Das lokale Modell braucht die Bridge nicht, es läuft direkt auf oMLX.
