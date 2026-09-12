# SmartNote

A notes app where you write a question and the answer appears right under it. Math is solved step by step, a Practice mode tutors you one step at a time, and subject folders let the AI learn your own lectures.

Feature specs are in [ai-notes-app-docs/](ai-notes-app-docs/README.md). The look follows the AI Notes design system (tokens and components in `app/ds.css`).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000, go to **Settings** and paste a Mistral API key (from console.mistral.ai). Notes work without a key; AI features need one.

## How it is built

- **Next.js + TypeScript**, one web app (installable as a PWA).
- **Local first:** notes, subjects, uploaded lectures and their search index live in the browser (IndexedDB, via Dexie). Nothing is stored on a server.
- **Mistral API** for answers, handwriting and photo reading (vision), document reading (Mistral OCR), lecture search (mistral-embed) and voice. The browser sends the user's key to `app/api/mistral/[...path]`, which forwards the request to Mistral and keeps nothing.

| Folder | What is in it |
|---|---|
| `app/` | Pages: home, subject, note, chat, settings, search, library |
| `components/` | Note editor, handwriting canvas, answer blocks, chat view, design-system components |
| `lib/` | Database, AI client, answer pipeline (ask, solve, verify), lecture search (RAG), export |
