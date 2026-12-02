---
type: C4 Component
title: Chat-Seite
status: stable
groma:
  id: chatpage
  parent: web
  code:
    - scanner: react
      file: apps/web/src/pages/ChatPage.tsx
    - scanner: typescript
      file: apps/web/src/pages/ChatPage.tsx
      symbol: ChatPage
    - scanner: react
      file: apps/web/src/pages/chat/ChatComposer.tsx
    - scanner: typescript
      file: apps/web/src/pages/chat/ChatComposer.tsx
      symbol: ChatComposer
    - scanner: react
      file: apps/web/src/pages/chat/ChatMessageList.tsx
    - scanner: typescript
      file: apps/web/src/pages/chat/ChatMessageList.tsx
      symbol: ChatMessageList
    - scanner: react
      file: apps/web/src/pages/chat/ChatToolbar.tsx
    - scanner: typescript
      file: apps/web/src/pages/chat/ChatToolbar.tsx
      symbol: ChatToolbar
    - scanner: react
      file: apps/web/src/pages/chat/MessageBubble.tsx
    - scanner: typescript
      file: apps/web/src/pages/chat/MessageBubble.tsx
      symbol: MessageBubble
    - scanner: react
      file: apps/web/src/pages/chat/PreviewPane.tsx
    - scanner: typescript
      file: apps/web/src/pages/chat/PreviewPane.tsx
      symbol: PreviewPane
description: Chat mit Nachrichtenliste, Eingabe und Werkzeugleiste neben der Live-Preview im iframe.
---

## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [apps/web/src/pages/ChatPage.tsx](../../../../../../apps/web/src/pages/ChatPage.tsx) | [apps/server/src/http/previewGateway.ts](../../../../../../apps/server/src/http/previewGateway.ts) | Lädt die Preview | iframe, HTTP und WebSocket |
| [apps/web/src/pages/ChatPage.tsx](../../../../../../apps/web/src/pages/ChatPage.tsx) | [apps/web/src/models/ChatPageModel.ts](../../../../../../apps/web/src/models/ChatPageModel.ts) | Steuert den Seitenzustand | Funktionsaufruf |
