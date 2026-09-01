# 05 — Solve Mode (Step-by-Step Solver)

## Purpose
The AI solves the whole problem for the user, explaining every step like a teacher: which method, the general form, which formula, and why each step is done.

## How to start
- Circle the question → tap **Solve**
- Write `solve:` before the question
- End a math line with `=`
- Inside a subject: "Solve the example on Lecture 3, slide 9"
- On a PDF / slide: circle an example → **Solve** (see 09)

## Example input
`x + y = 1, x − y = 0 — solve using Gaussian elimination`

## Fixed answer structure
1. **Method** — which method and why it fits this problem
2. **General form** — e.g. augmented matrix `[A | b]`
3. **Formula / rule** — rule used at each stage (e.g. `R2 → R2 − R1`)
4. **Steps** — each step with a one-line explanation
5. **Final answer** — highlighted
6. **Verification** — answer plugged back into the original problem

## Options on a solution
| Button | What it does |
|---|---|
| Solve another way | Switch method (e.g. substitution, Cramer's rule) |
| Explain this step more | Deeper explanation of one step |
| Let me try | Switch to **Practice mode** from the current step (see 06) |
| Practice similar | Generate a similar problem |
| Read aloud | Read steps one by one (see 07) |

- If the user does not name a method, the app picks one and states which one it used.

## Accuracy
Math answers are checked by a math engine (Wolfram Alpha / SymPy) before being shown. If the check fails, the AI re-solves; if it still fails, a warning "Please double-check this answer" is shown.

## Non-math subjects
For theory questions (e.g. Software Engineering), Solve mode gives: **Concept → Explanation → Example → Summary**, with sources from the lectures.

## Acceptance criteria
- [ ] Every math solution shows method, general form, formula, steps, final answer, verification
- [ ] User-named method is respected
- [ ] "Solve another way" and "Let me try" work
- [ ] Verification runs on every math answer
