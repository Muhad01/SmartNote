# AI Notes App — Documentation Index

A notes app (like Samsung Notes / OneNote) where you write a question and the answer appears right under it, math is solved step by step with full explanations, a Practice mode tutors you one step at a time, and subject folders let the AI learn your own lectures.

## Feature specs (`features/`)

| # | File | Feature |
|---|---|---|
| 01 | [01-core-notes.md](features/01-core-notes.md) | Notebooks, pages, typing + handwriting, sync, export |
| 02 | [02-quick-help-tip-bar.md](features/02-quick-help-tip-bar.md) | Small how-to bar at the top of every note |
| 03 | [03-subject-workspace.md](features/03-subject-workspace.md) | Subject folders, Lectures & Materials, My Notes & Results, Chat ↔ Note |
| 04 | [04-inline-ask.md](features/04-inline-ask.md) | Write a question, the answer appears under it |
| 05 | [05-solve-mode.md](features/05-solve-mode.md) | AI solves step by step (method, general form, formula, steps, verification) |
| 06 | [06-practice-mode.md](features/06-practice-mode.md) | You solve it, AI helps with a hint ladder and "Continue or stop?" |
| 07 | [07-voice.md](features/07-voice.md) | Voice questions, voice help, read aloud |
| 08 | [08-input-sources.md](features/08-input-sources.md) | Handwriting, camera / image, documents, screen capture |
| 09 | [09-pdf-slide-annotation.md](features/09-pdf-slide-annotation.md) | Extra writing space on PDFs and slides, study views |
| 10 | [10-study-tools.md](features/10-study-tools.md) | Practice generator, quiz, flashcards, summaries, formula sheet, progress |
| 11 | [11-settings.md](features/11-settings.md) | API key, language, answer style, pen, theme, privacy |
| 12 | [12-architecture-and-apis.md](features/12-architecture-and-apis.md) | How it works (pipeline), APIs & services, roadmap |

## UI design specs (`ui/`)

| File | Platform |
|---|---|
| [ui-website.md](ui/ui-website.md) | Web app (browser, PWA) |
| [ui-mobile.md](ui/ui-mobile.md) | Mobile app (Android / iOS phones, plus tablet notes) |
| [ui-desktop.md](ui/ui-desktop.md) | Desktop app (Windows / macOS / Linux laptops) |

## Shared vocabulary

| Term | Meaning |
|---|---|
| **Note** | A page the user writes on (typed and / or handwritten) |
| **Subject** | A folder for one course, e.g. "Software Engineering" |
| **Materials** | Uploaded lectures, slides, books, photos inside a subject |
| **Answer block** | The AI's answer, shown under a question in a different color |
| **Solve mode** | The AI does the whole problem |
| **Practice mode** | The user does the problem, AI only helps |
| **Tip bar** | Small how-to bar at the top of a note |
