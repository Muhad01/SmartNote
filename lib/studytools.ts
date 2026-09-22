"use client";
import { chat, chatJSON } from "./ai";
import { createDoc, db, docText, uid, type Block, type Card, type Doc, type ID, type QuizQuestion } from "./db";
import { getSettings } from "./settings";
import { materialText } from "./study";

/** Where study material comes from: one note, a notebook, one lecture, or a whole subject. */
export type StudySource =
  | { kind: "note"; docId: ID }
  | { kind: "notebook"; notebookId: ID }
  | { kind: "lecture"; subjectId: ID; materialId: ID }
  | { kind: "subject"; subjectId: ID };

export type Tool = "quiz" | "flashcards" | "sheet" | "important" | "practiceSet";

const lang = () => (getSettings().language === "ur" ? "Urdu" : "English");
const MAX = 50000;

export async function sourceText(src: StudySource): Promise<{ text: string; label: string; subjectId: ID | null }> {
  if (src.kind === "note") {
    const d = await db.docs.get(src.docId);
    return { text: d ? `${d.title}\n${docText(d)}` : "", label: d?.title ?? "Note", subjectId: d?.subjectId ?? null };
  }
  if (src.kind === "notebook") {
    const nb = await db.notebooks.get(src.notebookId);
    const docs = await db.docs.where("notebookId").equals(src.notebookId).filter((d) => !d.trashed).toArray();
    return { text: docs.map((d) => `# ${d.title}\n${docText(d)}`).join("\n\n").slice(0, MAX), label: nb?.name ?? "Notebook", subjectId: nb?.subjectId ?? null };
  }
  const scope = src.kind === "lecture" ? [src.materialId] : null;
  const m = await materialText(src.subjectId, scope, MAX);
  // The student's own notes in the subject count too.
  const notes = src.kind === "subject"
    ? (await db.docs.where("subjectId").equals(src.subjectId).filter((d) => !d.trashed && d.kind === "note").toArray()).map((d) => `# ${d.title}\n${docText(d)}`).join("\n\n")
    : "";
  const label = src.kind === "lecture" ? m.names[0] ?? "Lecture" : (await db.subjects.get(src.subjectId))?.name ?? "Subject";
  return { text: (m.text + "\n\n" + notes).slice(0, MAX), label, subjectId: src.subjectId };
}

function need(text: string) {
  if (text.trim().length < 40) throw new Error("There is not enough material here yet. Write some notes or upload lectures first.");
}

const SYS = () => `You are SmartNote, a study assistant. Answer in ${lang()}. Write math in LaTeX with $...$. Use only the study material given.`;

export async function makeQuiz(src: StudySource, o: { count: number; type: "mcq" | "written" | "mixed" }): Promise<Doc> {
  const { text, label, subjectId } = await sourceText(src);
  need(text);
  const r = await chatJSON<{ questions: { type: "mcq" | "written"; q: string; options?: string[]; answer: string; explanation: string }[] }>([
    { role: "system", content: `${SYS()} Reply as JSON: {"questions": [{"type": "mcq" | "written", "q": string, "options": string[] (4, only for mcq), "answer": string (for mcq: exactly one of the options), "explanation": string}]}.` },
    { role: "user", content: `Write ${o.count} ${o.type === "mixed" ? "questions, mixing multiple choice and short written" : o.type === "mcq" ? "multiple-choice questions" : "short written-answer questions"} that test understanding of this material.\n\n${text}` },
  ]);
  const questions: QuizQuestion[] = (r.questions ?? []).map((q) => ({ id: uid(), ...q, type: q.options?.length ? "mcq" : "written" }));
  if (!questions.length) throw new Error("Could not make a quiz from this material. Try again.");
  return createDoc({ kind: "quiz", title: `Quiz – ${label}`, subjectId, blocks: [], quiz: { questions } });
}

/** Grade a written answer: instant feedback. */
export async function gradeWritten(q: QuizQuestion, given: string) {
  return chatJSON<{ correct: boolean; feedback: string }>([
    { role: "system", content: `You grade a student's short answer. Be fair: accept answers with the same meaning. Reply as JSON: {"correct": boolean, "feedback": "one or two sentences"}. Answer in ${lang()}.` },
    { role: "user", content: `Question: ${q.q}\nModel answer: ${q.answer}\nStudent's answer: ${given}` },
  ]);
}

export async function makeFlashcards(src: StudySource, count = 15): Promise<Doc> {
  const { text, label, subjectId } = await sourceText(src);
  need(text);
  const r = await chatJSON<{ cards: { front: string; back: string }[] }>([
    { role: "system", content: `${SYS()} Reply as JSON: {"cards": [{"front": "a term or question", "back": "a short answer"}]}.` },
    { role: "user", content: `Make ${count} flashcards covering the key terms, definitions, formulas and facts.\n\n${text}` },
  ]);
  const now = Date.now();
  const cards: Card[] = (r.cards ?? []).map((c) => ({ id: uid(), front: c.front, back: c.back, due: now, interval: 0, reviews: 0 }));
  if (!cards.length) throw new Error("Could not make flashcards from this material. Try again.");
  return createDoc({ kind: "flashcards", title: `Flashcards – ${label}`, subjectId, blocks: [], cards });
}

/** Spaced repetition: Hard brings the card back in a minute; Easy pushes it out further each time. */
export function review(c: Card, easy: boolean): Card {
  const day = 86400000;
  const interval = easy ? Math.max(1, c.interval * 2.5 || 1) : 0;
  return { ...c, interval, reviews: c.reviews + 1, due: Date.now() + (easy ? interval * day : 60000) };
}

const NOTE_TOOLS: Record<"sheet" | "important", { title: string; kind: Doc["kind"]; prompt: string }> = {
  sheet: { title: "Formula & definition sheet", kind: "sheet", prompt: "Collect every formula and definition from this material into one sheet. Group by topic with headings. For each formula, say what each symbol means in one line." },
  important: { title: "Important questions", kind: "note", prompt: "List 10 likely exam questions from this material, most important first. Under each, give a one-line hint of what a full answer must include." },
};

export async function makeNoteTool(tool: Exclude<Tool, "quiz" | "flashcards">, src: StudySource): Promise<Doc> {
  const { text, label, subjectId } = await sourceText(src);
  need(text);
  if (tool === "practiceSet") {
    const r = await chatJSON<{ problems: string[] }>([
      { role: "system", content: `${SYS()} Reply as JSON: {"problems": string[]}. No solutions.` },
      { role: "user", content: `Write 5 practice problems like the examples and exercises in this material, from easier to harder.

${text}` },
    ]);
    return createDoc({ title: `Practice set – ${label}`, subjectId, blocks: [
      ...(r.problems ?? []).map((p, i): Block => ({ id: uid(), type: "text", text: `${i + 1}. ${p}` })),
      { id: uid(), type: "text", text: "Circle a problem and tap Practice, or write solve: before it." },
    ] });
  }
  const t = NOTE_TOOLS[tool];
  const content = await chat([{ role: "system", content: `${SYS()} Use Markdown.` }, { role: "user", content: `${t.prompt}\n\n${text}` }]);
  return createDoc({
    kind: t.kind, title: `${t.title} – ${label}`, subjectId,
    blocks: [{ id: uid(), type: "answer", kind: "summary", question: t.title, content, sources: [], detail: "full", status: "done" }],
  });
}

/** "Give me 5 more like this": new problems of the same type, each on its own line, ready to circle → Practice. */
export async function moreLikeThis(problem: string, n: number, harder: boolean, subjectId: ID | null): Promise<Doc> {
  const r = await chatJSON<{ problems: string[] }>([
    { role: "system", content: `You write practice problems. Reply as JSON: {"problems": string[]}. Write math in LaTeX with $...$. No solutions. Answer in ${lang()}.` },
    { role: "user", content: `Write ${n} new problems of the same type as this one, ${harder ? "each a little harder than the last" : "at the same difficulty"}:\n${problem}` },
  ]);
  const blocks: Block[] = [
    { id: uid(), type: "text", text: `Practice set based on: ${problem}` },
    ...(r.problems ?? []).map((p, i): Block => ({ id: uid(), type: "text", text: `${i + 1}. ${p}` })),
    { id: uid(), type: "text", text: "Circle a problem and tap Practice, or write solve: before it." },
  ];
  return createDoc({ title: `Practice set – ${problem.replace(/\$/g, "").slice(0, 40)}`, subjectId, blocks });
}

/** Practice sessions, quiz scores and the study streak (days in a row with study activity). */
export async function progress() {
  const docs = await db.docs.filter((d) => !d.trashed).toArray();
  const practice = docs.filter((d) => d.kind === "practice" && d.practice).sort((a, b) => b.updatedAt - a.updatedAt);
  const quizzes = docs.filter((d) => d.kind === "quiz" && d.quiz?.finishedAt).sort((a, b) => b.quiz!.finishedAt! - a.quiz!.finishedAt!);
  const days = new Set(docs.map((d) => new Date(d.updatedAt).toDateString()));
  let streak = 0;
  for (let d = new Date(); days.has(d.toDateString()); d.setDate(d.getDate() - 1)) streak++;
  return { practice, quizzes, streak, cardsDue: docs.filter((d) => d.kind === "flashcards").reduce((n, d) => n + (d.cards ?? []).filter((c) => c.due <= Date.now()).length, 0) };
}
