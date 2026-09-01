# 08 — Input Sources (Recognition)

## Purpose
Get questions and material into the app from anywhere: handwriting, photos, documents, and the screen.

## 8.1 Handwriting recognition
- Reads handwritten notes and handwritten math
- Math converted to clean, editable LaTeX
- If unsure, shows "Did you mean…?" with the recognized text for quick correction

## 8.2 Camera / image scan
1. Tap 📷 → take a photo of a textbook, worksheet, or whiteboard (or pick from gallery)
2. Crop to the question
3. Choose: **Ask** · **Solve** · **Practice** · **Add to notes** · **Add to subject materials**

## 8.3 Documents
- Supported: PDF, PPTX, DOCX, images; scanned pages read with vision AI
- Ask about the document: "Explain this paragraph", "Solve Q3 on page 12"
- Answers refer back to the exact page / slide
- Documents inside a subject are part of that subject's knowledge (see 03)

## 8.4 Screen capture
| Platform | How it works |
|---|---|
| Desktop (Windows / macOS / Linux) | Global shortcut (e.g. `Ctrl+Shift+Q`) → select any screen region (lecture video, website, online quiz) → mini popup: **Ask / Solve / Practice / Save to note** |
| Android | Floating bubble (optional) or Share menu sends a screenshot to the app |
| iPhone / iPad | Screenshot → Share to the app (iOS does not allow live screen reading) |
| Web | Upload / paste a screenshot (`Ctrl+V`) |

## Acceptance criteria
- [ ] Handwritten math converts to LaTeX accurately on common problems
- [ ] Photo → crop → Solve works end to end
- [ ] PDF / PPTX / DOCX questions answered with page / slide reference
- [ ] Desktop screen capture works with a global shortcut
- [ ] Android share-to-app works
