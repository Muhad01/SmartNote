# 02 — Quick-Help Tip Bar

## Purpose
A small, thin bar at the top of every note that tells the user how to use the AI features, so nobody has to guess the shortcuts.

## Default tip
> 💡 **Ask:** end a line with `?` · **Solve:** circle → **Solve** or end with `=` · **Practice:** circle → **Practice** · **Stuck?** write `?` or tap 🎤

## Context-aware tips
The tip changes depending on what is on the page.

| Situation | Tip shown |
|---|---|
| Empty new note | "Write a question and end it with `?` — the answer appears below it." |
| Math on the page | "To solve this step by step, circle it and tap **Solve**. To try it yourself, tap **Practice**." |
| Imported PDF / slide | "Need space? Drag the page edge or tap ➕ to add a blank page. Circle any example to **Solve** or **Practice** it." |
| Practice mode | "Stuck? Write `?`, tap **Hint**, or hold 🎤 and ask." |
| Solve mode | "Want to try the rest yourself? Tap **Let me try**." |
| Subject chat | "Answers come from your lectures. Tap a source to open the slide." |

## Behavior
- **Collapsible:** tap ⌃ to shrink to a small 💡 icon; tap 💡 to expand again
- **Remembers state** per user (collapsed stays collapsed)
- **"Show me"** link on each tip plays a 3-second animation of the gesture
- **Can be turned off** in Settings → Tip bar
- Never covers writing space: it pushes the page down slightly instead of floating on top

## Acceptance criteria
- [ ] Tip bar appears on every note by default
- [ ] Tip text changes based on page content / mode
- [ ] Collapse and hide settings are saved
- [ ] "Show me" animation plays for each tip
