# 03 — Subject Workspace

## Purpose
One folder for each subject. The user puts all lecture material in it and the AI learns everything inside. Questions, solutions, and notes are then based on **the user's own lectures**, not general internet knowledge.

## Folder structure
```
📁 Software Engineering            ← subject folder
 ├── 📂 Lectures & Materials       ← everything you upload
 │    ├── Lecture 1 – SDLC.pdf
 │    ├── Lecture 2 – Requirements.pptx
 │    ├── Textbook – Sommerville.pdf
 │    └── Board photo – Week 3.jpg
 └── 📂 My Notes & Results         ← everything you and the AI create
      ├── Chat – UML questions
      ├── Notes – Agile vs Waterfall
      ├── Summary – Lecture 2
      └── Practice – Use case diagram
```

## User flow
1. **Create a subject** — e.g. "Software Engineering". The two sub-folders are created automatically.
2. **Add materials** — upload slides, PDFs, books, photos, Word files into **Lectures & Materials**. A progress indicator shows "Reading Lecture 2… (14 / 40 slides)". Scanned pages and images are read too.
3. **Study** — use **Chat mode** or **Note mode** (switch with one button). The AI knows the full content of every lecture in that subject.
4. **Everything created** (chats, notes, summaries, solved examples, practice) is saved automatically in **My Notes & Results**.

## Chat mode ↔ Note mode (switch 💬 / ✏️)
| Mode | How it works |
|---|---|
| 💬 **Chat mode** | Type questions like ChatGPT. Answers are based on the lectures. Any answer can be saved with **Save to notes**. |
| ✏️ **Note mode** | A notes page with pen / pencil and keyboard. Write a question; the answer appears below it (see 04 Inline Ask). The page becomes a study note. |

- Switching keeps the same context: a question started in chat can be continued in a note, and vice versa.

## Lecture-aware answers
- Every answer shows **where it came from**, e.g. *"Lecture 4, slide 12"* or *"Textbook, p. 87"*. Tapping it opens that exact slide / page.
- Explanations follow the instructor's terms, examples, and notation.
- If something is not in the materials, the AI says so, then gives a general answer labelled *"Not from your lectures"*.

## What the user can do
| Action | Example |
|---|---|
| Ask questions | "What is the difference between verification and validation?" |
| Find an example | "Where is the example of a use case diagram?" → shows the slide and explains it |
| Solve an example | "Solve the example on Lecture 3, slide 9" → **Solve mode** (05) |
| Practice | "Give me a question like this to practice" → **Practice mode** (06) |
| Summary | One lecture, several lectures, or the whole subject |
| Rewrite in simple words | Difficult slide or paragraph → easy English or Urdu |
| Exam prep | Quiz, flashcards, important questions, definition / formula sheet |
| Make notes | "Make study notes for Lecture 5" → editable note in My Notes & Results |

## Scope control
A filter at the top of chat / note: **Whole subject** · **One lecture** · **Selected files**.

## Subject home screen shows
- Materials count and reading status
- Recent chats and notes
- Quick actions: **Summarize**, **Quiz me**, **Simplify**, **Make notes**
- Weak topics for this subject (from 10 Study Tools)

## Acceptance criteria
- [ ] Creating a subject creates both sub-folders
- [ ] PDF, PPTX, DOCX, and images can be uploaded; scanned pages are readable
- [ ] Answers include a clickable source (file + slide / page)
- [ ] Questions outside the materials are clearly labelled
- [ ] Chat answers can be saved as notes; switching modes keeps context
- [ ] Scope filter limits answers to the chosen files
