# 12 — How It Works, APIs & Roadmap

## Pipeline
Every AI feature follows the same five steps:

```
 ┌──────────┐   ┌────────────┐   ┌─────────────┐   ┌──────────────────┐   ┌──────────┐
 │ 1.CAPTURE│ → │ 2.RECOGNIZE│ → │ 3.UNDERSTAND│ → │ 4.SOLVE & VERIFY │ → │ 5.DISPLAY│
 └──────────┘   └────────────┘   └─────────────┘   └──────────────────┘   └──────────┘
```

1. **Capture** — handwriting, typed text, photo, document, screen capture, or voice
2. **Recognize** — vision AI → clean text; math reader → exact LaTeX; speech → text
3. **Understand** — decide the intent (ask / solve / practice hint / check step / summarize) and collect context (page, lectures in the subject)
4. **Solve & verify** — AI writes the answer; math is double-checked with a math engine
5. **Display** — answer block under the question, formatted math, or voice

Practice mode uses the same pipeline with the AI instructed to give one step at a time.

## Subject knowledge (RAG)
1. Uploaded materials are split into chunks (per slide / page section)
2. Chunks are stored as embeddings with file name + slide / page number
3. For each question, the most relevant chunks are retrieved and given to the AI
4. The answer cites the chunks it used → clickable sources

## APIs & services
| Job | Options |
|---|---|
| Reasoning + vision | Gemini / GPT / Claude |
| Math OCR | Mathpix (vision LLM fallback) |
| Math verification | Wolfram Alpha API or SymPy |
| Document reading | PDF / DOCX / PPTX extraction + vision LLM for scans |
| Embeddings & search | Supabase pgvector (or similar) |
| Speech-to-text | Whisper / Gemini / Google STT |
| Text-to-speech | OS / browser TTS or cloud TTS |
| Auth, database, storage, sync | Supabase |

## Platforms
| Platform | Notes |
|---|---|
| Web app (PWA) | First release |
| Desktop app | Wrapper of the web app with global screen-capture shortcut |
| Android / iOS | Native apps with pen support and share-to-app |

## Roadmap

### Phase 1 — MVP
- [ ] Core notes (01) + tip bar (02)
- [ ] Subject workspace with Chat ↔ Note and lecture-based answers (03)
- [ ] Inline Ask (04)
- [ ] Solve mode (05)

### Phase 2 — Tutor
- [ ] Practice mode with hint ladder and "Continue / Stop" (06)
- [ ] Mistake checking
- [ ] Voice (07)

### Phase 3 — Inputs
- [ ] PDF / slide annotation and study views (09)
- [ ] Camera / image scan, documents, screen capture (08)

### Phase 4 — Study & polish
- [ ] Study tools (10)
- [ ] Cross-device sync, settings (11)

### Phase 5 — Native apps
- [ ] Desktop app
- [ ] Android app
- [ ] iOS / iPadOS app
