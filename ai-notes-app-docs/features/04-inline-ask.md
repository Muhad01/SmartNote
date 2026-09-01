# 04 — Inline Ask

## Purpose
No more switching to ChatGPT while studying. The user asks directly inside the note, and the answer appears right under the question.

## How to trigger
| Method | Example |
|---|---|
| End the line with `?` | `What is polymorphism?` |
| End a math line with `=` | `2x + 3 = 11, x =` |
| Lasso → **Ask** | Circle any handwritten or typed text, tap **Ask** |
| Slash command | `/ask explain recursion` |
| Voice | Hold 🎤 and speak (see 07) |

Auto-trigger on `?` / `=` waits ~1.5 seconds after the user stops writing, so it never interrupts mid-sentence. It can be switched to "manual only" in Settings.

## Answer block
- Appears directly under the question, indented, in a different color with an **AI** label
- Short loading state: "Thinking…" with a small animation
- Math is formatted (LaTeX); code is highlighted
- Answers stream in word by word

### Answer block actions
`Collapse` · `Edit` · `Regenerate` · `Shorter` · `Simpler` · `Follow-up` · `Convert to note text` · `Delete` · `Read aloud 🔊`

## Detail levels
| Level | Result |
|---|---|
| Short | Just the answer, 1–2 lines |
| Full | Answer + explanation |
| Hint only | A nudge without the answer |

Default chosen in Settings; can be changed per answer.

## Context
- Uses the current page as context ("explain the second paragraph above")
- Inside a subject, uses the subject's lectures (see 03) and shows sources

## Acceptance criteria
- [ ] Ending a line with `?` produces an answer block under it
- [ ] Lasso + Ask works on handwriting
- [ ] Answer blocks are visually distinct and can be collapsed, edited, regenerated, deleted
- [ ] Detail level can be changed per answer
- [ ] Inside a subject, answers show sources
