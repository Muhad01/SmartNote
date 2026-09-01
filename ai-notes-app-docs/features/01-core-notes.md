# 01 — Core Notes App

## Purpose
The base of everything: a fast, comfortable notes app that works with keyboard, pen, and finger. All AI features live inside these notes.

## Features

| Feature | Description |
|---|---|
| Notebooks & pages | Organize notes into notebooks and pages; notebooks can sit inside subjects (see 03) |
| Typing + handwriting | Keyboard on computer; pen / finger on tablet and phone — both on the same page |
| Page types | Infinite canvas, or fixed pages: lined, grid, dotted, blank |
| Pen tools | Pen, pencil, highlighter, eraser, lasso select, shapes, text box |
| Math formatting | Typed or handwritten math shown as clean formatted math (LaTeX) |
| Insert | Images, PDFs, slides, tables, links, audio |
| Search | Search typed text, handwritten text, and imported documents |
| Undo / redo & history | Unlimited undo; page version history |
| Cross-device sync | Start on tablet in class, continue on laptop at home |
| Offline | Saved notes open and can be edited offline; AI features need internet |
| Export | PDF, image (PNG), Markdown |
| Share | Share a read-only link or export to send |

## User flow
1. Open app → **Home** shows Subjects, recent notes, and **+ New**.
2. Tap **+ New note** → choose page type → start writing.
3. Notes save automatically (no save button).

## AI content rule
AI answers are always placed in a separate **answer block** (different color, label "AI") so the user can always tell their own writing apart from AI writing.

## Acceptance criteria
- [ ] A user can create, rename, move, and delete notebooks and notes
- [ ] Handwriting and typing work on the same page
- [ ] Handwritten text is searchable
- [ ] Notes auto-save and sync between two devices within a few seconds
- [ ] Notes open offline
- [ ] Export to PDF keeps handwriting and AI answer blocks
