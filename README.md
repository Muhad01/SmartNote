# SmartNote

A notes app where you write a question and the answer appears right under it. Math is solved step by step, a Practice mode tutors you one step at a time, and subject folders let the AI learn your own lectures.

Feature specs are in [ai-notes-app-docs/](ai-notes-app-docs/README.md). The look follows the AI Notes design system (tokens and components in `app/ds.css`).

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000, go to **Settings** and paste a Mistral API key (from console.mistral.ai). Notes work without a key; AI features need one.

If PDFs do not open, the PDF worker was not copied (some npm versions skip install scripts): run `npm run postinstall`.

## Install on a phone or computer (PWA)

Run a production build (`npm run build && npm start`), open it in Chrome or Edge and choose **Install app**.

- **Offline:** once installed, the app and every saved note open without internet. AI features say they need a connection.
- **Share to SmartNote (Android):** share a photo or PDF from another app to SmartNote; it opens in Scan so you can ask about it. iOS does not support sharing into web apps.

## Desktop app (Windows, Mac, Linux)

The `desktop/` folder wraps the app in Electron and adds a system-wide shortcut: **Ctrl+Shift+Q** (Cmd+Shift+Q on Mac) takes a screenshot and opens it in Scan, so you can ask about anything on screen.

```bash
npm run build
cd desktop
npm install
node node_modules/electron/install.js   # only if npm skipped Electron's download
npm start
```

## How it is built

- **Next.js + TypeScript**, one web app (installable as a PWA).
- **Local first:** notes, subjects, uploaded lectures and their search index live in the browser (IndexedDB, via Dexie). Nothing is stored on a server.
- **Mistral API** for answers, handwriting and photo reading (vision), document reading (Mistral OCR), lecture search (mistral-embed) and voice. The browser sends the user's key to `app/api/mistral/[...path]`, which forwards the request to Mistral and keeps nothing.

| Folder | What is in it |
|---|---|
| `app/` | Pages: home, subject, note, chat, settings, search, library |
| `components/` | Note editor, handwriting canvas, answer blocks, chat view, design-system components |
| `lib/` | Database, AI client, answer pipeline (ask, solve, verify), lecture search (RAG), export |
| `public/sw.js` | Service worker: offline pages and the Android share target |
| `desktop/` | Electron wrapper with the screen-capture shortcut |
