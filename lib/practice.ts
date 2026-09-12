"use client";
import { chat, chatJSON } from "./ai";
import { createDoc, db, uid, type Doc, type ID, type PracticeState, type TutorMsg } from "./db";
import { getSettings } from "./settings";

const lang = () => (getSettings().language === "ur" ? "Urdu" : "English");
const TUTOR = () => `You are a patient tutor in SmartNote's Practice mode. The STUDENT solves the problem; you only help when asked, one step at a time, and you never reveal more than asked. Answer in ${lang()}. Use Markdown and LaTeX ($...$) for math. Be brief.`;

function context(p: PracticeState) {
  const work = p.lines.filter((l) => l.text.trim()).map((l, i) => `${i + 1}. ${l.text}${l.byAI ? "   (done by tutor)" : ""}`).join("\n") || "(nothing written yet)";
  return `Problem: ${p.problem}${p.method ? `\nMethod: ${p.method}` : ""}\n\nStudent's work so far:\n${work}`;
}

/** Create a practice session (same problem, or a new similar / harder one) and save it in My Notes & Results. */
export async function startPractice(o: {
  problem: string; mode: "same" | "similar" | "harder"; subjectId: ID | null; sourceDocId?: ID | null;
  method?: string; difficulty?: number; intro?: string;
}): Promise<Doc> {
  const r = await chatJSON<{ problem: string; topic: string; method?: string }>([
    { role: "system", content: `You set practice problems. Reply as JSON: {"problem": string, "topic": string, "method": string}. "topic" is a short topic name (2-4 words, e.g. "Row operations"). "method" is the method the problem asks for, or "" if none. Write math in LaTeX with $...$. Answer in ${lang()}.` },
    { role: "user", content: o.mode === "same"
      ? `Return this problem unchanged, with its topic and method:\n${o.problem}`
      : `Write ONE new problem of the same type as this one, ${o.mode === "harder" ? "a bit harder" : "at the same difficulty"}, with different numbers or details. Do not solve it.\n\nOriginal:\n${o.problem}` },
  ]);
  const p: PracticeState = {
    problem: r.problem || o.problem, method: o.method || r.method || undefined, topic: r.topic || "General",
    difficulty: (o.difficulty ?? 1) + (o.mode === "harder" ? 1 : 0),
    lines: [{ id: uid(), text: "" }], tutor: o.intro ? [{ id: uid(), role: "tutor", text: o.intro }] : [],
    level: 0, hints: 0, mistakes: 0, fixed: 0, status: "working", sourceDocId: o.sourceDocId ?? null,
  };
  return createDoc({ kind: "practice", title: (r.problem || o.problem).replace(/\$/g, "").slice(0, 60), subjectId: o.subjectId, blocks: [], practice: p });
}

/** Change a practice session atomically (several async helpers may finish at once). */
export async function mutate(id: ID, fn: (p: PracticeState) => PracticeState) {
  await db.transaction("rw", db.docs, async () => {
    const d = await db.docs.get(id);
    if (!d?.practice) return;
    await db.docs.update(id, { practice: fn(d.practice), updatedAt: Date.now() });
  });
}

const LADDER = [
  "",
  "Give ONE short guiding question (a nudge) about the student's NEXT step only. No formulas, no numbers worked out, no answer.",
  "State only the formula or rule the student needs for their NEXT step, in one or two lines. Do not apply it.",
  "Do ONLY the student's next step: show it and explain it in one or two sentences. Do not go further. Do not ask anything at the end.",
];

/** Next rung of the hint ladder: nudge → formula → one step ("Continue, or try from here?"). */
export async function nextHint(id: ID, question?: string) {
  const d = await db.docs.get(id);
  if (!d?.practice) return;
  const p = d.practice;
  const level = Math.min(3, p.level + 1);
  const msgId = uid();
  const student: TutorMsg[] = question ? [{ id: uid(), role: "student", text: question }] : [];
  await mutate(id, (s) => ({ ...s, level, hints: s.hints + 1, tutor: [...s.tutor, ...student, { id: msgId, role: "tutor", text: "", level, thinking: true }] }));
  try {
    const ask = question ? `The student asks: "${question}". Answer it as a hint at this level. ` : "";
    const text = await chat([
      { role: "system", content: TUTOR() },
      { role: "user", content: `${context(p)}\n\n${ask}${LADDER[level]}` },
    ], { onToken: (t) => void mutate(id, (s) => ({ ...s, tutor: s.tutor.map((m) => (m.id === msgId ? { ...m, text: t } : m)) })) });
    await mutate(id, (s) => ({
      ...s,
      tutor: s.tutor.map((m) => (m.id === msgId ? { ...m, text: level === 3 ? `${text}\n\n**Continue, or do you want to try from here?**` : text, thinking: false, askContinue: level === 3 } : m)),
      // The step the tutor did goes into the work area, marked as the tutor's.
      lines: level === 3 ? addTutorLine(s.lines, text) : s.lines,
    }));
  } catch (e) {
    await mutate(id, (s) => ({ ...s, level: p.level, hints: Math.max(0, s.hints - 1), tutor: s.tutor.map((m) => (m.id === msgId ? { ...m, text: (e as Error).message, thinking: false } : m)) }));
  }
}

function addTutorLine(lines: PracticeState["lines"], text: string) {
  const first = text.split("\n").map((l) => l.trim()).find((l) => /[=→]|\\to|R_?\d/.test(l)) ?? text.split("\n")[0];
  const kept = lines.filter((l) => l.text.trim());
  return [...kept, { id: uid(), text: first.replace(/^[-*\d.)\s]+/, ""), byAI: true, state: "ok" as const }, { id: uid(), text: "" }];
}

/** "I'll try": control goes back to the student; the ladder restarts for their next step. */
export function stopHere(id: ID) {
  return mutate(id, (s) => ({ ...s, level: 0, tutor: s.tutor.map((m) => ({ ...m, askContinue: false })) }));
}

/** "Continue" / "Solve it for me": the tutor finishes the whole solution with explanations. */
export async function solveRest(id: ID) {
  const d = await db.docs.get(id);
  if (!d?.practice) return;
  const msgId = uid();
  await mutate(id, (s) => ({ ...s, tutor: [...s.tutor.map((m) => ({ ...m, askContinue: false })), { id: msgId, role: "tutor", text: "", thinking: true }] }));
  const text = await chat([
    { role: "system", content: `${TUTOR()} Now the student asked you to finish. Continue from the student's last correct line and complete the solution step by step, one line of explanation per step, ending with **Answer:** and a short check.` },
    { role: "user", content: context(d.practice) },
  ], { onToken: (t) => void mutate(id, (s) => ({ ...s, tutor: s.tutor.map((m) => (m.id === msgId ? { ...m, text: t } : m)) })) });
  await mutate(id, (s) => ({ ...s, solvedByAI: true, solution: text, status: "done", level: 0,
    result: { correct: true, feedback: "The tutor finished this one. Try a similar problem on your own next." },
    tutor: s.tutor.map((m) => (m.id === msgId ? { ...m, text, thinking: false } : m)) }));
}

/** Mistake check on the student's latest line (after a pause). The fix is never shown, only "why" on request. */
export async function checkLine(id: ID, lineId: ID) {
  const d = await db.docs.get(id);
  const p = d?.practice;
  const line = p?.lines.find((l) => l.id === lineId);
  if (!p || !line?.text.trim() || line.byAI) return;
  const text = line.text;
  await mutate(id, (s) => ({ ...s, lines: s.lines.map((l) => (l.id === lineId ? { ...l, state: "checking" } : l)) }));
  try {
    const upto = p.lines.slice(0, p.lines.findIndex((l) => l.id === lineId) + 1);
    const r = await chatJSON<{ correct: boolean; why: string }>([
      { role: "system", content: `You check ONE line of a student's work. Is the LAST line a correct step (valid algebra, follows from the problem and previous lines)? A line that is a correct partial step counts as correct. Reply as JSON: {"correct": boolean, "why": "if wrong: what is wrong, in one sentence, WITHOUT giving the corrected line"}. Answer in ${lang()}.` },
      { role: "user", content: context({ ...p, lines: upto }) },
    ]);
    await mutate(id, (s) => ({
      ...s,
      mistakes: s.mistakes + (!r.correct && !line.wasWrong ? 1 : 0),
      fixed: s.fixed + (r.correct && line.wasWrong ? 1 : 0),
      lines: s.lines.map((l) => (l.id === lineId && l.text === text
        ? { ...l, state: r.correct ? "ok" : "wrong", why: r.correct ? undefined : r.why, wasWrong: r.correct ? false : true } : l)),
    }));
  } catch {
    await mutate(id, (s) => ({ ...s, lines: s.lines.map((l) => (l.id === lineId ? { ...l, state: undefined } : l)) }));
  }
}

/** "I'm done": check the final answer and fill the result card. */
export async function finish(id: ID) {
  const d = await db.docs.get(id);
  if (!d?.practice) return;
  const r = await chatJSON<{ correct: boolean; feedback: string }>([
    { role: "system", content: `Check whether the student's work reaches the correct final answer. Reply as JSON: {"correct": boolean, "feedback": "one or two encouraging sentences; if wrong, say where to look without giving the answer"}. Answer in ${lang()}.` },
    { role: "user", content: context(d.practice) },
  ]);
  await mutate(id, (s) => ({ ...s, status: r.correct ? "done" : "working", result: r }));
}

export function stats(p: PracticeState) {
  const alone = p.lines.filter((l) => l.text.trim() && !l.byAI && l.state !== "wrong").length;
  return { alone, hints: p.hints, fixed: p.fixed };
}

/** Topics where the student needed the most hints in the last 7 days. */
export async function weakTopics(subjectId?: ID | null) {
  const since = Date.now() - 7 * 86400000;
  const docs = await db.docs.where("kind").equals("practice").filter((d) => !d.trashed && d.updatedAt > since && (subjectId === undefined || d.subjectId === subjectId)).toArray();
  const by = new Map<string, { topic: string; hints: number; sessions: number; last: Doc }>();
  for (const d of docs) {
    const p = d.practice!;
    const t = by.get(p.topic) ?? { topic: p.topic, hints: 0, sessions: 0, last: d };
    t.hints += p.hints + p.mistakes; t.sessions++;
    if (d.updatedAt > t.last.updatedAt) t.last = d;
    by.set(p.topic, t);
  }
  return [...by.values()].filter((t) => t.hints > 0).sort((a, b) => b.hints - a.hints).slice(0, 5);
}
